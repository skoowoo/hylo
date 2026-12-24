package agent

import (
	"context"
	"net/http"
	"sync"

	"github.com/hardhacker/hylo/internal/config"
)

// ModelCache caches ProbeModels output keyed by Hylo's AxleConfig so config
// edits invalidate immediately without background polling.
type ModelCache struct {
	mu         sync.Mutex
	configFn   func() config.AxleConfig
	httpClient *http.Client
	lastCfg    config.AxleConfig
	loaded     bool
	state      ModelsState
}

// NewModelCache creates a cache backed by configFn.
func NewModelCache(configFn func() config.AxleConfig) *ModelCache {
	return &ModelCache{configFn: configFn}
}

func (c *ModelCache) currentConfig() config.AxleConfig {
	if c.configFn == nil {
		return config.AxleConfig{}
	}
	return c.configFn()
}

// Get returns the current models state, re-probing when force is true or config changed.
func (c *ModelCache) Get(ctx context.Context, force bool) ModelsState {
	cfg := c.currentConfig()
	if !force {
		c.mu.Lock()
		if c.loaded && c.lastCfg == cfg {
			st := c.state
			c.mu.Unlock()
			return st
		}
		c.mu.Unlock()
	}
	return c.Refresh(ctx)
}

// SetHTTPClient uses the same outbound client as Axle runs, including Hylo's proxy.
func (c *ModelCache) SetHTTPClient(client *http.Client) {
	c.mu.Lock()
	c.httpClient = client
	c.loaded = false
	c.mu.Unlock()
}

// Refresh synchronously re-probes providers and models and updates the cache.
func (c *ModelCache) Refresh(ctx context.Context) ModelsState {
	cfg := c.currentConfig()
	c.mu.Lock()
	client := c.httpClient
	c.mu.Unlock()
	st := ProbeModels(ctx, cfg, client)
	c.mu.Lock()
	c.lastCfg = cfg
	c.state = st
	c.loaded = true
	c.mu.Unlock()
	return st
}
