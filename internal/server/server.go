package server

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"syscall"
	"time"

	"github.com/hardhacker/hylo/internal/agent"
	"github.com/hardhacker/hylo/internal/apps"
	"github.com/hardhacker/hylo/internal/channels"
	"github.com/hardhacker/hylo/internal/config"
	"github.com/hardhacker/hylo/internal/connector"
	"github.com/hardhacker/hylo/internal/desktop"
	"github.com/hardhacker/hylo/internal/live"
	"github.com/hardhacker/hylo/internal/mate"
	"github.com/hardhacker/hylo/internal/plugin"
	"github.com/hardhacker/hylo/internal/plugins/assets"
	"github.com/hardhacker/hylo/internal/plugins/compile"
	"github.com/hardhacker/hylo/internal/plugins/gitsync"
	"github.com/hardhacker/hylo/internal/plugins/renamesync"
	"github.com/hardhacker/hylo/internal/plugins/search"
	"github.com/hardhacker/hylo/internal/prompt"
	"github.com/hardhacker/hylo/internal/pulse"
	"github.com/hardhacker/hylo/internal/relaunch"
	"github.com/hardhacker/hylo/internal/server/handler"
	"github.com/hardhacker/hylo/internal/skills"
	"github.com/hardhacker/hylo/internal/storage"
	"github.com/hardhacker/hylo/internal/util"
)

const shutdownTimeout = 15 * time.Second

// ErrRestart means Run stopped for POST /api/server/restart; the caller relaunches the process.
var ErrRestart = errors.New("restart requested")

// Server manages a TCP listener for HTTP.
type Server struct {
	handler        http.Handler
	logger         *slog.Logger
	cfg            *config.Config
	vault          *storage.Vault
	pluginMgr      *plugin.Manager
	agent          *handler.AgentAPI
	endRuns        context.CancelFunc
	restart        chan struct{}
	relayConnector *connector.Connector
}

// New creates a Server from the given config, logger, and Vault.
// It initialises any enabled plugins and wires the vault event hook.
func New(cfg *config.Config, cfgFileLoaded string, logger *slog.Logger, vault *storage.Vault) *Server {
	proxy, err := config.ParseProxy(cfg.Server.Proxy)
	if err != nil {
		logger.Error("server.proxy", "err", err)
	}
	skills.InstallGitHTTP(proxy)

	feed := live.NewFeed()
	skillsMgr := skills.Open(vault.Root())
	skillsMgr.SyncBuiltins(logger)
	skillsMgr.LinkEnabled(logger)
	skillsMgr.SetOnChange(feed.Notify(live.TopicSkills))

	mgr := plugin.NewManager(logger)
	var relayConnector *connector.Connector
	if cfg.Relay.Active() {
		// The connector always dials loopback, even if the HTTP server is bound
		// on all interfaces, so Relay can never select a local target.
		target := net.JoinHostPort("127.0.0.1", strconv.Itoa(cfg.Server.Port))
		relayConnector = connector.New(cfg.Relay, target, logger)
		mgr.Register(relayConnector)
		logger.Info("relay connector registered", "server_id", cfg.Relay.ServerID)
	}
	mgr.Register(live.NewPlugin(feed))

	// The search plugin is always active: it drives all full-text index updates
	// in response to vault events and backtracks unindexed notes on startup.
	searchPlugin := search.New(cfg.Plugins.Search, vault, logger)
	mgr.Register(searchPlugin)

	mgr.Register(assets.New(vault, logger, proxy))
	logger.Info("assets plugin registered")

	// rename_sync is always active: it finishes the vault-wide wikilink/
	// source_notes sweep that Vault.RenameNote enqueues but doesn't run
	// inline (see internal/plugins/renamesync).
	mgr.Register(renamesync.New(vault, logger))
	logger.Info("rename_sync plugin registered")

	var gitPlugin *gitsync.Plugin
	if cfg.Plugins.GitSync.Enabled {
		gs, err := gitsync.New(cfg.Plugins.GitSync, vault.Root(), logger)
		if err != nil {
			logger.Warn("git_sync plugin could not be created", "err", err)
		} else {
			mgr.Register(gs)
			gitPlugin = gs
			logger.Info("git_sync plugin registered")
		}
	}

	var compilePlugin *compile.Plugin
	if dp, err := compile.New(vault, logger); err != nil {
		logger.Warn("compile plugin could not be created", "err", err)
	} else {
		dp.SetDispatch(mgr.Dispatch)
		mgr.Register(dp)
		compilePlugin = dp
		logger.Info("compile plugin registered")
	}

	// Mate runner: fires agent runs on vault events matching trigger configs.
	var appsMgr *apps.Manager
	var mateStore *mate.Store
	var mateRunner *mate.Runner
	var channelHub *channels.Hub
	if ms, err := mate.Open(vault.Root()); err != nil {
		logger.Warn("mate store unavailable", "err", err)
	} else {
		mateStore = ms
		appsMgr = openApps(vault.Root(), ms, proxy, feed, logger)
		skillsMgr.SetReserved(apps.SkillOwner)
		for old, repl := range prompt.SupersededMain {
			if err := ms.ReplaceMainPrompt(old, repl); err != nil {
				logger.Warn("mate: replace superseded main bot prompt", "err", err)
			}
		}
		for old, repl := range prompt.Superseded {
			if err := ms.ReplacePrompt(old, repl); err != nil {
				logger.Warn("mate: replace superseded trigger prompt", "err", err)
			}
		}
		for old, repl := range skills.Retired {
			if repl == "" {
				continue
			}
			if err := ms.RenameSkill(old, repl); err != nil {
				logger.Warn("mate: rename skill in prompts", "from", old, "to", repl, "err", err)
			}
		}
		channelHub = channels.NewHub(ms, vault.Root(), filepath.Join(vault.Root(), storage.UploadDir), logger, proxy)
		ms.SetOnChange(func() {
			feed.Notify(live.TopicBots)()
			channelHub.Reload()
			if appsMgr != nil {
				// A new main bot gets its apps, a deleted bot's folder loses them.
				go appsMgr.Reconcile()
			}
		})
		ms.SetOnChat(func(ids []string) {
			c := live.Change{Topic: live.TopicChat, Op: "change"}
			if len(ids) > 0 {
				c.Data = ids
			}
			feed.Publish(c)
		})
		if err := ms.MarkStalledRunMessagesAsFailed(); err != nil {
			logger.Warn("mate: mark stalled messages failed", "err", err)
		}
		mateRunner = mate.NewRunner(ms, logger)
		mgr.Register(mateRunner)
		mgr.Register(channelHub)
		logger.Info("mate_runner plugin registered")
	}

	// Wire vault mutations → plugin event bus.
	vault.SetEventHook(func(e plugin.Event) {
		mgr.Dispatch(e)
	})

	agentCache := agent.NewAgentCache(0, nil)
	agentCache.WarmUp()
	ah := handler.NewAgentAPI(logger, cfg, vault, agent.NewHub(), mateStore, agentCache)
	runsCtx, endRuns := context.WithCancel(context.Background())
	ah.SetLifetime(runsCtx)
	if appsMgr != nil {
		ah.SetApps(appsMgr)
	}

	var desk *desktop.Tracker
	var rounds *pulse.Pulse
	if mateStore != nil {
		proactiveCfg := mate.DefaultProactiveConfig()
		if main, err := mateStore.MainBot(); err == nil && main != nil && main.Proactive != nil {
			proactiveCfg = *main.Proactive
		}
		// Presence only serves rounds, so it is kept only while they run.
		desk = desktop.New(mateStore, proactiveCfg.Enabled)
		deps := pulse.Deps{
			Store: mateStore, Desk: desk, Round: ah.Pulse, Wake: ah.Wake, Idle: ah.ChatIdle,
			ReadNote: func(path string) string {
				if b, err := vault.ReadNote(storage.Path(path)); err == nil {
					return string(b)
				}
				return ""
			},
			ChangesFile: filepath.Join(vault.Root(), ".hylo", "pulse_changes.json"),
		}
		if channelHub != nil {
			deps.Pushable = channelHub.Pushable
		}
		if p, err := pulse.New(deps, proactiveCfg, logger); err != nil {
			logger.Warn("pulse: not started", "err", err)
		} else {
			mgr.Register(p)
			rounds = p
			ah.SetRounds(proactiveCfg.Enabled)
			logger.Info("pulse plugin registered")
		}
	}

	s := &Server{
		logger:         logger,
		cfg:            cfg,
		vault:          vault,
		pluginMgr:      mgr,
		agent:          ah,
		endRuns:        endRuns,
		restart:        make(chan struct{}, 1),
		relayConnector: relayConnector,
	}
	s.handler = newRouter(logger, cfg, vault, cfgFileLoaded, gitPlugin, searchPlugin, compilePlugin, mateStore, mateRunner, skillsMgr, appsMgr, feed, cfg.Server.APIKey, channelHub, proxy, ah, rounds, desk, relayConnector, s.requestRestart)
	return s
}

// openApps opens the user's connected apps, whose credentials and skills live
// outside the vault while which bots use them lives in it, and checks them in
// the background. Apps' skills sit apart from the user's.
func openApps(root string, ms *mate.Store, proxy config.Proxy, feed *live.Feed, logger *slog.Logger) *apps.Manager {
	home, err := os.UserHomeDir()
	if err != nil {
		logger.Warn("apps unavailable", "err", err)
		return nil
	}
	dir := filepath.Join(home, ".hylo", "apps")
	sk := skills.OpenAt(filepath.Join(dir, "skills"), root, filepath.Join(root, ".hylo", "app_skills.json"))
	sk.SetOnChange(feed.Notify(live.TopicApps))
	sk.LinkEnabled(logger)
	m, err := apps.New(apps.Options{
		Dir:       dir,
		StateFile: filepath.Join(root, ".hylo", "apps.json"),
		Bots:      appBots(ms),
		Skills:    sk,
		HTTP:      &http.Client{Transport: proxy.Transport(), Timeout: 30 * time.Second},
		Logger:    logger,
		OnChange:  feed.Notify(live.TopicApps),
	})
	if err != nil {
		logger.Warn("apps unavailable", "err", err)
		return nil
	}
	go m.CheckAll(context.Background())
	return m
}

// appBots lists the bots as apps see them: id, name, and the folder their skills go in.
func appBots(ms *mate.Store) func() ([]apps.Bot, error) {
	return func() ([]apps.Bot, error) {
		mates, err := ms.ListMates()
		if err != nil {
			return nil, err
		}
		out := make([]apps.Bot, 0, len(mates))
		for _, m := range mates {
			dir, err := util.CleanVaultDir(m.Cwd)
			if err != nil {
				continue
			}
			out = append(out, apps.Bot{ID: m.ID, Name: m.Name, Main: m.Main, Dir: dir})
		}
		return out, nil
	}
}

func (s *Server) requestRestart() {
	select {
	case s.restart <- struct{}{}:
	default:
	}
}

func writeServerPIDFile(path string) error {
	dir := filepath.Dir(path)
	if dir != "." && dir != "" {
		if err := os.MkdirAll(dir, 0755); err != nil {
			return err
		}
	}
	line := strconv.Itoa(os.Getpid()) + "\n"
	return os.WriteFile(path, []byte(line), 0600)
}

// Run starts the configured TCP listener and blocks until a shutdown signal is
// received, then performs a graceful shutdown. If pidFile is non-empty, the
// process ID is written after Listen succeeds and the file is removed when Run
// returns (including after shutdown or early serve errors).
func (s *Server) Run(pidFile string) error {
	addr := s.cfg.Server.TCPAddr()
	l, err := net.Listen("tcp", addr)
	if err != nil {
		return fmt.Errorf("tcp listen %s: %w", addr, err)
	}

	if pidFile != "" {
		if err := writeServerPIDFile(pidFile); err != nil {
			_ = l.Close()
			return fmt.Errorf("write pid file: %w", err)
		}
		defer func() {
			if err := os.Remove(pidFile); err != nil && !os.IsNotExist(err) {
				s.logger.Warn("remove pid file", "path", pidFile, "err", err)
			}
		}()
	}

	protocol := "http"
	if s.cfg.Server.TLSEnabled() {
		protocol = "https"
	}
	s.logger.Info("listening", "protocol", protocol, "addr", addr)

	// baseCtx is the parent for all HTTP request contexts. Cancelling it causes
	// long-lived connections (SSE, streaming) to see ctx.Done() and exit cleanly,
	// allowing srv.Shutdown to complete without hitting the deadline.
	baseCtx, cancelBase := context.WithCancel(context.Background())
	defer cancelBase()

	srv := &http.Server{
		Handler:      s.handler,
		ReadTimeout:  time.Duration(s.cfg.Server.ReadTimeout) * time.Second,
		WriteTimeout: time.Duration(s.cfg.Server.WriteTimeout) * time.Second,
		BaseContext:  func(net.Listener) context.Context { return baseCtx },
	}

	// Start the vault watcher so that files dropped directly into the vault
	// directory (outside the API) are picked up and indexed automatically.
	// The watcher is best-effort: failure is logged but does not prevent serving.
	watchCtx, cancelWatch := context.WithCancel(context.Background())
	defer cancelWatch()
	if err := s.vault.StartWatcher(watchCtx, s.logger); err != nil {
		s.logger.Warn("vault watcher could not start", "err", err)
	} else {
		s.logger.Info("vault watcher started", "root", s.vault.Root())
	}

	// Start plugins.
	pluginCtx, cancelPlugins := context.WithCancel(context.Background())
	defer cancelPlugins()
	s.pluginMgr.Start(pluginCtx)

	errCh := make(chan error, 1)
	go func() {
		var err error
		if s.cfg.Server.TLSEnabled() {
			err = srv.ServeTLS(l, s.cfg.Server.CertFile, s.cfg.Server.KeyFile)
		} else {
			err = srv.Serve(l)
		}
		if err != nil && !errors.Is(err, http.ErrServerClosed) {
			errCh <- fmt.Errorf("serve %s: %w", l.Addr(), err)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)

	restarting := false
	select {
	case err := <-errCh:
		return err
	case sig := <-quit:
		s.logger.Info("shutdown signal received", "signal", sig)
	case <-s.restart:
		restarting = true
		s.logger.Info("restart requested")
	}

	// Notify swallows later SIGINT/SIGTERM. Restore the default terminate
	// action so a second Ctrl+C or kill stops the process immediately if
	// graceful shutdown is stuck.
	signal.Reset(syscall.SIGINT, syscall.SIGTERM)

	// Backstop for a shutdown step that ignores the context (index close,
	// sqlite close). os.Exit skips defers, so drop the pid file here.
	forceExit := time.AfterFunc(shutdownTimeout+5*time.Second, func() {
		s.logger.Error("shutdown timed out; forcing exit")
		if pidFile != "" {
			_ = os.Remove(pidFile)
		}
		if restarting {
			relaunch.SelfOrExit()
		}
		os.Exit(1)
	})
	defer forceExit.Stop()

	ctx, cancel := context.WithTimeout(context.Background(), shutdownTimeout)
	defer cancel()

	s.logger.Info("graceful shutdown", "timeout", shutdownTimeout)
	err = s.shutdown(ctx, srv, cancelBase)
	if restarting {
		// The relaunch frees whatever a failed step still holds.
		if err != nil {
			s.logger.Warn("restarting after incomplete shutdown", "err", err)
		}
		return ErrRestart
	}
	return err
}

func (s *Server) shutdown(ctx context.Context, srv *http.Server, cancelBase context.CancelFunc) error {
	// Kill agent processes first: a relaunch keeps the PID, so they would
	// otherwise outlive the old server and keep writing next to the new one.
	s.endRuns()
	// Cancel base context so SSE/streaming handlers exit their select loops
	// and connections close, letting Shutdown complete well within the timeout.
	cancelBase()

	if err := srv.Shutdown(ctx); err != nil {
		return fmt.Errorf("shutdown: %w", err)
	}
	// Stop plugins before closing the vault so any final commits can complete.
	s.pluginMgr.Stop(ctx)

	// Waited after the plugins, so no trigger or channel can start another run.
	if !waitWithin(ctx, s.agent.Wait) {
		s.logger.Warn("agent runs did not stop within shutdown timeout")
	}

	s.closeVault(ctx)
	s.logger.Info("server stopped")
	return nil
}

func waitWithin(ctx context.Context, wait func()) bool {
	done := make(chan struct{})
	go func() {
		wait()
		close(done)
	}()
	select {
	case <-done:
		return true
	case <-ctx.Done():
		return false
	}
}

// closeVault releases the sqlite database without letting a stuck connection
// hold the process open. On timeout the process still exits and the OS
// reclaims the file.
func (s *Server) closeVault(ctx context.Context) {
	done := make(chan struct{})
	go func() {
		defer close(done)
		if err := s.vault.Close(); err != nil {
			s.logger.Warn("vault close error", "err", err)
		}
	}()
	select {
	case <-done:
	case <-ctx.Done():
		s.logger.Warn("vault close timed out")
	}
}
