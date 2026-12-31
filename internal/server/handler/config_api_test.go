package handler

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/hardhacker/hylo/internal/config"
)

func TestVersionIdentifiesHyloServer(t *testing.T) {
	h := New(slog.New(slog.NewTextHandler(io.Discard, nil)), &config.Config{})
	rec := httptest.NewRecorder()
	h.Version(rec, httptest.NewRequest(http.MethodPost, "/version", nil))
	if !strings.Contains(rec.Body.String(), `"app":"hylo"`) {
		t.Fatalf("unexpected body: %s", rec.Body.String())
	}
}

func testConfigFile(t *testing.T, cfg *config.Config) (*ConfigHTTP, string) {
	t.Helper()
	path := filepath.Join(t.TempDir(), "config.toml")
	m, err := config.ConfigToMap(cfg)
	if err != nil {
		t.Fatal(err)
	}
	if err := config.WriteConfigToml(path, m); err != nil {
		t.Fatal(err)
	}
	logger := slog.New(slog.NewTextHandler(io.Discard, nil))
	return NewConfigHTTP(logger, cfg, path), path
}

func patchConfig(h *ConfigHTTP, remote string, xff string, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPatch, "/api/config", strings.NewReader(body))
	req.RemoteAddr = remote
	if xff != "" {
		req.Header.Set("X-Forwarded-For", xff)
	}
	rec := httptest.NewRecorder()
	h.Patch(rec, req)
	return rec
}

func TestRemotePatchCannotChangeServerSettings(t *testing.T) {
	cfg := &config.Config{Server: config.ServerConfig{Host: "127.0.0.1", Port: 54321, APIKey: "secret"}}
	h, path := testConfigFile(t, cfg)

	rec := patchConfig(h, "10.1.2.3:443", "", `{"patch":{"server":{"host":"0.0.0.0"}}}`)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("remote patch: %d %s", rec.Code, rec.Body.String())
	}
	rec = patchConfig(h, "127.0.0.1:9", "8.8.8.8", `{"patch":{"server":{"api_key":"stolen"}}}`)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("proxied patch: %d %s", rec.Code, rec.Body.String())
	}
	rec = patchConfig(h, "127.0.0.1:9", "", `{"patch":{"server":{"host":"0.0.0.0"}}}`)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("loopback patch: %d %s", rec.Code, rec.Body.String())
	}
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(raw), "0.0.0.0") || strings.Contains(string(raw), "stolen") {
		t.Fatalf("server settings were written:\n%s", raw)
	}

	rec = patchConfig(h, "127.0.0.1:9", "", `{"patch":{"server":{"proxy":"http://127.0.0.1:7890","host":"0.0.0.0"}}}`)
	if rec.Code != http.StatusForbidden {
		t.Fatalf("proxy mixed with host: %d %s", rec.Code, rec.Body.String())
	}
	rec = patchConfig(h, "10.1.2.3:443", "", `{"patch":{"server":{"proxy":"http://127.0.0.1:7890"}}}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("proxy patch: %d %s", rec.Code, rec.Body.String())
	}
	raw, err = os.ReadFile(path)
	if err != nil || !strings.Contains(string(raw), "http://127.0.0.1:7890") || strings.Contains(string(raw), "0.0.0.0") {
		t.Fatalf("proxy not saved cleanly: %v\n%s", err, raw)
	}

	rec = patchConfig(h, "10.1.2.3:443", "", `{"patch":{"vault":{"path":"/tmp/remote-vault"}}}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("vault patch: %d %s", rec.Code, rec.Body.String())
	}
	raw, err = os.ReadFile(path)
	if err != nil || !strings.Contains(string(raw), "/tmp/remote-vault") {
		t.Fatalf("vault path not saved: %v\n%s", err, raw)
	}
}

func TestAPIKeyIsNeverRevealed(t *testing.T) {
	cfg := &config.Config{Server: config.ServerConfig{Host: "127.0.0.1", Port: 54321, APIKey: "secret"}}
	h, _ := testConfigFile(t, cfg)

	req := httptest.NewRequest(http.MethodGet, "/api/config?reveal_secrets=1", nil)
	req.RemoteAddr = "127.0.0.1:9"
	rec := httptest.NewRecorder()
	h.Get(rec, req)
	if rec.Code != http.StatusOK {
		t.Fatalf("get: %d", rec.Code)
	}
	if strings.Contains(rec.Body.String(), `"api_key":"secret"`) {
		t.Fatal("api key was returned")
	}
}

func TestPatchWritesVaultKeysToTheOpenVault(t *testing.T) {
	vault := t.TempDir()
	cfg := &config.Config{Vault: config.VaultConfig{Path: vault}}
	h, path := testConfigFile(t, cfg)

	rec := patchConfig(h, "127.0.0.1:9", "", `{"patch":{"plugins":{"git_sync":{"enabled":true,"branch":"main","remote":"https://example.com/v.git","debounce":"2m"}}}}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("patch: %d %s", rec.Code, rec.Body.String())
	}
	global, _ := os.ReadFile(path)
	if strings.Contains(string(global), "example.com") || strings.Contains(string(global), "2m") {
		t.Fatalf("global file:\n%s", global)
	}
	local, err := os.ReadFile(config.VaultConfigPath(vault))
	if err != nil || !strings.Contains(string(local), "example.com") || !strings.Contains(string(local), "2m") {
		t.Fatalf("vault file: %v\n%s", err, local)
	}
}

func TestPatchRejectsBadVaultValue(t *testing.T) {
	vault := t.TempDir()
	h, _ := testConfigFile(t, &config.Config{Vault: config.VaultConfig{Path: vault}})
	rec := patchConfig(h, "127.0.0.1:9", "", `{"patch":{"plugins":{"git_sync":{"enabled":"maybe"}}}}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("bad bool: %d %s", rec.Code, rec.Body.String())
	}
	if _, err := os.Stat(config.VaultConfigPath(vault)); !os.IsNotExist(err) {
		t.Fatalf("bad value was written: %v", err)
	}
}

func TestPatchWritesNothingWhenVaultPartIsInvalid(t *testing.T) {
	vault := t.TempDir()
	h, path := testConfigFile(t, &config.Config{Vault: config.VaultConfig{Path: vault}})
	before, _ := os.ReadFile(path)
	rec := patchConfig(h, "127.0.0.1:9", "", `{"patch":{"plugins":{"git_sync":{"enabled":true,"debounce":"7m"}}}}`)
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("enabled without branch: %d %s", rec.Code, rec.Body.String())
	}
	if after, _ := os.ReadFile(path); string(after) != string(before) {
		t.Fatalf("global part was written:\n%s", after)
	}
}

func TestConfigPatchAxleHotReloadAndSecretMask(t *testing.T) {
	vault := t.TempDir()
	cfg := &config.Config{Vault: config.VaultConfig{Path: vault}}
	h, path := testConfigFile(t, cfg)
	var callbackKey string
	h.SetOnAxleChange(func(_ context.Context, a config.AxleConfig) {
		callbackKey = a.DeepSeek.APIKey
	})

	rec := patchConfig(h, "127.0.0.1:9", "", `{"patch":{"axle":{"default_model":"deepseek/deepseek-flash","deepseek":{"api_key":"sk-secret-123"}}}}`)
	if rec.Code != http.StatusOK {
		t.Fatalf("patch axle: %d %s", rec.Code, rec.Body.String())
	}
	var resp map[string]any
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	if resp["restart_required"] != false {
		t.Errorf("restart_required = %v, want false", resp["restart_required"])
	}
	if got := cfg.AxleSnapshot().DeepSeek.APIKey; got != "sk-secret-123" {
		t.Errorf("in-memory DeepSeek.APIKey = %q, want sk-secret-123", got)
	}
	if callbackKey != "sk-secret-123" {
		t.Errorf("callback DeepSeek.APIKey = %q, want sk-secret-123", callbackKey)
	}
	disk, err := os.ReadFile(path)
	if err != nil || !strings.Contains(string(disk), "sk-secret-123") {
		t.Fatalf("expected persisted key in %s, err=%v", path, err)
	}

	getReq := httptest.NewRequest(http.MethodGet, "/api/config", nil)
	getRec := httptest.NewRecorder()
	h.Get(getRec, getReq)
	if getRec.Code != http.StatusOK {
		t.Fatalf("GET /api/config: %d %s", getRec.Code, getRec.Body.String())
	}
	var getResp struct {
		Values  map[string]any  `json:"values"`
		Secrets map[string]bool `json:"secrets"`
	}
	if err := json.Unmarshal(getRec.Body.Bytes(), &getResp); err != nil {
		t.Fatal(err)
	}
	if !getResp.Secrets["axle.deepseek.api_key"] {
		t.Errorf("expected secrets[axle.deepseek.api_key] = true, got %+v", getResp.Secrets)
	}
	axleMap, _ := getResp.Values["axle"].(map[string]any)
	dsMap, _ := axleMap["deepseek"].(map[string]any)
	if dsMap["api_key"] != nil {
		t.Errorf("expected masked api_key=nil, got %v", dsMap["api_key"])
	}
}

func TestLegacyGoogleConfigMigratesToGeminiAndMasks(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "config.toml")
	if err := os.WriteFile(path, []byte("[vault]\npath = "+`"`+filepath.Join(dir, "vault")+`"`+"\n\n[axle.google]\napi_key = \"AIza-legacy\"\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	cfg, _, err := config.Load(path)
	if err != nil {
		t.Fatalf("Load: %v", err)
	}
	if cfg.Axle.Gemini.APIKey != "AIza-legacy" || cfg.Axle.Google.APIKey != "" {
		t.Fatalf("expected legacy google migrated to gemini, got gemini=%q google=%q", cfg.Axle.Gemini.APIKey, cfg.Axle.Google.APIKey)
	}
	h := NewConfigHTTP(slog.New(slog.NewTextHandler(io.Discard, nil)), cfg, path)
	rec := httptest.NewRecorder()
	h.Get(rec, httptest.NewRequest(http.MethodGet, "/api/config", nil))
	if rec.Code != http.StatusOK {
		t.Fatalf("GET /api/config: %d %s", rec.Code, rec.Body.String())
	}
	if strings.Contains(rec.Body.String(), "AIza-legacy") {
		t.Fatalf("legacy gemini api key leaked in GET /api/config: %s", rec.Body.String())
	}
	var resp struct {
		Secrets map[string]bool `json:"secrets"`
	}
	if err := json.Unmarshal(rec.Body.Bytes(), &resp); err != nil {
		t.Fatal(err)
	}
	if !resp.Secrets["axle.gemini.api_key"] {
		t.Fatalf("expected secrets[axle.gemini.api_key]=true, got %+v", resp.Secrets)
	}
}
