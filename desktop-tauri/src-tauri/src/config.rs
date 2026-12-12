use std::fs;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};

pub const DEFAULT_SERVER_URL: &str = "http://127.0.0.1:54321";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct NotifySettings {
    #[serde(default = "default_true")]
    pub text_enabled: bool,
    #[serde(default = "default_true")]
    pub sound_enabled: bool,
    #[serde(default = "default_sound")]
    pub sound: String,
}

impl Default for NotifySettings {
    fn default() -> Self {
        Self {
            text_enabled: true,
            sound_enabled: true,
            sound: default_sound(),
        }
    }
}

fn default_true() -> bool {
    true
}

fn default_sound() -> String {
    "beep".to_string()
}

pub const LOCAL_ID: &str = "local";

#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum ServerKind {
    Local,
    Remote,
}

/// One Hylo server (a vault). `key` is the remote's API key, kept in this file
/// (see `save` for permissions) and never sent to the page.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ServerEntry {
    pub id: String,
    pub name: String,
    pub url: String,
    pub kind: ServerKind,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub key: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase", default)]
pub struct Appearance {
    pub mode: String,
    pub light_theme: String,
    pub dark_theme: String,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct AppearancePatch {
    pub mode: Option<String>,
    pub light_theme: Option<String>,
    pub dark_theme: Option<String>,
}

impl AppearancePatch {
    pub fn apply(self, current: &Appearance) -> Result<Appearance, String> {
        let next = Appearance {
            mode: self.mode.unwrap_or_else(|| current.mode.clone()),
            light_theme: self
                .light_theme
                .unwrap_or_else(|| current.light_theme.clone()),
            dark_theme: self
                .dark_theme
                .unwrap_or_else(|| current.dark_theme.clone()),
        };
        next.validate()?;
        Ok(next)
    }
}

impl Default for Appearance {
    fn default() -> Self {
        Self {
            mode: "system".into(),
            light_theme: "default-light".into(),
            dark_theme: "default-dark".into(),
        }
    }
}

impl Appearance {
    pub fn validate(&self) -> Result<(), String> {
        if !matches!(self.mode.as_str(), "light" | "dark" | "system") {
            return Err("invalid appearance mode".into());
        }
        for id in [&self.light_theme, &self.dark_theme] {
            if id.is_empty()
                || id.len() > 64
                || !id.as_bytes()[0].is_ascii_lowercase()
                || !id
                    .bytes()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == b'-')
            {
                return Err("invalid theme id".into());
            }
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct ConfigFile {
    #[serde(default, deserialize_with = "deserialize_logo")]
    pub logo: crate::brand::LogoVariant,
    #[serde(default)]
    pub servers: Vec<ServerEntry>,
    #[serde(default)]
    pub active_id: String,
    /// Missing means on.
    #[serde(default = "default_true")]
    pub auto_start_server: bool,
    /// What a bot reaching out on its own shows and plays.
    #[serde(default, alias = "inboxNotify")]
    pub notify: NotifySettings,
    /// Missing means done: only a fresh install starts with it pending.
    #[serde(default)]
    pub onboarding: Onboarding,
    #[serde(default, deserialize_with = "deserialize_appearance")]
    pub appearance: Appearance,
}

fn deserialize_logo<'de, D>(deserializer: D) -> Result<crate::brand::LogoVariant, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let value = serde_json::Value::deserialize(deserializer)?;
    Ok(serde_json::from_value(value).unwrap_or_default())
}

fn deserialize_appearance<'de, D>(deserializer: D) -> Result<Appearance, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let value = serde_json::Value::deserialize(deserializer)?;
    let appearance = serde_json::from_value::<Appearance>(value).unwrap_or_default();
    Ok(if appearance.validate().is_ok() {
        appearance
    } else {
        Appearance::default()
    })
}

/// "dark" / "light", or None for following the OS.
pub fn theme_choice(theme: &str) -> Option<tauri::Theme> {
    match theme {
        "dark" => Some(tauri::Theme::Dark),
        "light" => Some(tauri::Theme::Light),
        _ => None,
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Onboarding {
    #[serde(default)]
    pub pending: bool,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub step: String,
}

impl Default for ConfigFile {
    fn default() -> Self {
        let mut cfg = Self {
            logo: crate::brand::LogoVariant::default(),
            servers: Vec::new(),
            active_id: String::new(),
            auto_start_server: true,
            notify: NotifySettings::default(),
            onboarding: Onboarding::default(),
            appearance: Appearance::default(),
        };
        cfg.ensure_valid();
        cfg
    }
}

/// Trims, drops a trailing slash and requires http(s) with a host.
pub fn normalize_url(raw: &str) -> Result<String, String> {
    let url = raw.trim().trim_end_matches('/');
    let parsed = url::Url::parse(url).map_err(|_| format!("invalid URL: {raw}"))?;
    if !matches!(parsed.scheme(), "http" | "https") || parsed.host_str().is_none() {
        return Err("URL must start with http:// or https://".into());
    }
    Ok(url.to_string())
}

impl ConfigFile {
    pub fn load(data_dir: &Path) -> Self {
        let path = config_path(data_dir);
        let Ok(raw) = fs::read_to_string(path) else {
            return Self::default();
        };
        let value: serde_json::Value = serde_json::from_str(&raw).unwrap_or_default();
        let mut cfg: Self = serde_json::from_value(value.clone()).unwrap_or_default();
        if value.get("appearance").is_none() {
            if let Some(mode @ ("light" | "dark")) = value.get("theme").and_then(|v| v.as_str()) {
                cfg.appearance.mode = mode.into();
            }
        }
        cfg.ensure_valid();
        cfg
    }

    /// Guarantees a local entry and a valid active server.
    fn ensure_valid(&mut self) {
        if !self.servers.iter().any(|s| s.id == LOCAL_ID) {
            self.servers.insert(
                0,
                ServerEntry {
                    id: LOCAL_ID.into(),
                    name: "Local".into(),
                    url: DEFAULT_SERVER_URL.to_string(),
                    kind: ServerKind::Local,
                    key: None,
                },
            );
        }
        if !self.servers.iter().any(|s| s.id == self.active_id) {
            self.active_id = LOCAL_ID.into();
        }
    }

    fn new_id(&self) -> String {
        (1..)
            .map(|n| format!("srv-{n}"))
            .find(|id| !self.servers.iter().any(|s| &s.id == id))
            .expect("unbounded range")
    }

    pub fn find(&self, id: &str) -> Option<&ServerEntry> {
        self.servers.iter().find(|s| s.id == id)
    }

    pub fn find_by_url(&self, url: &str) -> Option<&ServerEntry> {
        self.servers.iter().find(|s| s.url == url)
    }

    pub fn add_remote(
        &mut self,
        name: &str,
        url: &str,
        key: Option<String>,
    ) -> Result<ServerEntry, String> {
        let url = normalize_url(url)?;
        if self.find_by_url(&url).is_some() {
            return Err("this server is already in the list".into());
        }
        let name = match name.trim() {
            "" => host_label(&url),
            n => n.to_string(),
        };
        let entry = ServerEntry {
            id: self.new_id(),
            name,
            url,
            kind: ServerKind::Remote,
            key,
        };
        self.servers.push(entry.clone());
        Ok(entry)
    }

    pub fn set_key(&mut self, id: &str, key: String) -> Result<(), String> {
        let entry = self
            .servers
            .iter_mut()
            .find(|s| s.id == id)
            .ok_or("unknown server")?;
        entry.key = Some(key);
        Ok(())
    }

    pub fn rename(&mut self, id: &str, name: &str) -> Result<(), String> {
        let name = name.trim();
        if name.is_empty() {
            return Err("name cannot be empty".into());
        }
        let entry = self
            .servers
            .iter_mut()
            .find(|s| s.id == id)
            .ok_or("unknown server")?;
        entry.name = name.to_string();
        Ok(())
    }

    /// The local server cannot be removed. Removing the active one falls back to it.
    pub fn remove(&mut self, id: &str) -> Result<(), String> {
        if id == LOCAL_ID {
            return Err("the local server cannot be removed".into());
        }
        let before = self.servers.len();
        self.servers.retain(|s| s.id != id);
        if self.servers.len() == before {
            return Err("unknown server".into());
        }
        if self.active_id == id {
            self.active_id = LOCAL_ID.into();
        }
        Ok(())
    }

    pub fn save(&self, data_dir: &Path) -> Result<(), String> {
        fs::create_dir_all(data_dir).map_err(|e| e.to_string())?;
        let raw = serde_json::to_vec_pretty(self).map_err(|e| e.to_string())?;
        write_private(&config_path(data_dir), &raw).map_err(|e| e.to_string())
    }
}

/// The file holds API keys, so keep it readable by the owner only. Also
/// tightens a file an older version created with default permissions.
fn write_private(path: &Path, data: &[u8]) -> std::io::Result<()> {
    #[cfg(unix)]
    {
        use std::io::Write;
        use std::os::unix::fs::{OpenOptionsExt, PermissionsExt};
        let mut f = fs::OpenOptions::new()
            .write(true)
            .create(true)
            .truncate(true)
            .mode(0o600)
            .open(path)?;
        f.write_all(data)?;
        fs::set_permissions(path, fs::Permissions::from_mode(0o600))
    }
    #[cfg(not(unix))]
    {
        fs::write(path, data)
    }
}

fn host_label(url: &str) -> String {
    url::Url::parse(url)
        .ok()
        .and_then(|u| u.host_str().map(str::to_string))
        .unwrap_or_else(|| url.to_string())
}

pub fn config_path(data_dir: &Path) -> PathBuf {
    data_dir.join("config.json")
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parse(json: &str) -> ConfigFile {
        let mut cfg: ConfigFile = serde_json::from_str(json).unwrap();
        cfg.ensure_valid();
        cfg
    }

    #[test]
    fn logo_preference_migrates_without_changing_other_settings() {
        for value in [
            serde_json::Value::Null,
            serde_json::json!(42),
            serde_json::json!("removed-logo"),
        ] {
            let cfg = parse(&serde_json::json!({"logo": value, "autoStartServer": false, "appearance": {"mode": "dark"}}).to_string());
            assert_eq!(cfg.logo, crate::brand::LogoVariant::Chromatic);
            assert!(!cfg.auto_start_server);
            assert_eq!(cfg.appearance.mode, "dark");
        }
        let mut cfg = parse("{}");
        cfg.logo = crate::brand::LogoVariant::Classic;
        assert_eq!(parse(&serde_json::to_string(&cfg).unwrap()), cfg);
        assert!(crate::brand::LogoVariant::parse("unknown").is_err());
    }

    #[test]
    fn missing_autostart_stays_on() {
        let cfg = parse("{}");
        assert!(cfg.auto_start_server);
        assert!(cfg.notify.text_enabled);
        assert_eq!(cfg.notify.sound, "beep");
    }

    #[test]
    fn empty_config_gets_the_local_server() {
        let cfg = parse("{}");
        assert_eq!(cfg.servers.len(), 1);
        assert_eq!(cfg.active_id, LOCAL_ID);
        let active = cfg.find(&cfg.active_id).unwrap();
        assert_eq!(active.url, DEFAULT_SERVER_URL);
        assert_eq!(active.kind, ServerKind::Local);
    }

    #[test]
    fn existing_config_skips_onboarding() {
        assert!(!parse("{}").onboarding.pending);
        let cfg = parse(r#"{"onboarding":{"pending":true,"step":"vault"}}"#);
        assert!(cfg.onboarding.pending);
        assert_eq!(cfg.onboarding.step, "vault");
    }

    #[test]
    fn dangling_active_id_falls_back_to_local() {
        let cfg = parse(r#"{"activeId":"gone"}"#);
        assert_eq!(cfg.active_id, LOCAL_ID);
    }

    #[test]
    fn add_remove_rename() {
        let mut cfg = parse("{}");
        let a = cfg.add_remote("", "https://a.example.com/", None).unwrap();
        assert_eq!(a.name, "a.example.com");
        assert!(cfg
            .add_remote("dup", "https://a.example.com", None)
            .is_err());
        assert!(cfg.add_remote("bad", "ftp://x", None).is_err());
        let b = cfg
            .add_remote("Work", "http://10.0.0.2:54321", None)
            .unwrap();
        assert_ne!(a.id, b.id);

        cfg.rename(&b.id, " Office ").unwrap();
        assert_eq!(cfg.find(&b.id).unwrap().name, "Office");
        assert!(cfg.rename(&b.id, "  ").is_err());

        cfg.active_id = b.id.clone();
        cfg.remove(&b.id).unwrap();
        assert_eq!(cfg.active_id, LOCAL_ID);
        assert!(cfg.remove(LOCAL_ID).is_err());
        assert!(cfg.remove("nope").is_err());
    }

    #[test]
    fn keys_roundtrip() {
        let mut cfg = parse("{}");
        let a = cfg
            .add_remote("A", "https://a.example.com", Some("k1".into()))
            .unwrap();
        assert_eq!(cfg.find(&a.id).unwrap().key.as_deref(), Some("k1"));
        cfg.set_key(&a.id, "k2".into()).unwrap();
        assert_eq!(cfg.find(&a.id).unwrap().key.as_deref(), Some("k2"));
        cfg.set_key(LOCAL_ID, "local-key".into()).unwrap();
        assert!(cfg.set_key("nope", "x".into()).is_err());

        let again = parse(&serde_json::to_string(&cfg).unwrap());
        assert_eq!(again.find(&a.id).unwrap().key.as_deref(), Some("k2"));
        assert_eq!(
            again.find(LOCAL_ID).unwrap().key.as_deref(),
            Some("local-key")
        );
        // Keyless entries do not serialize a "key" field at all.
        assert!(!serde_json::to_string(&parse("{}"))
            .unwrap()
            .contains("\"key\""));
    }

    #[cfg(unix)]
    #[test]
    fn saved_config_is_owner_only() {
        use std::os::unix::fs::PermissionsExt;
        let dir = std::env::temp_dir().join(format!("hylo-cfg-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(config_path(&dir), "{}").unwrap();
        fs::set_permissions(config_path(&dir), fs::Permissions::from_mode(0o644)).unwrap();

        let mut cfg = ConfigFile::default();
        cfg.add_remote("A", "https://a.example.com", Some("secret".into()))
            .unwrap();
        cfg.save(&dir).unwrap();

        let mode = fs::metadata(config_path(&dir))
            .unwrap()
            .permissions()
            .mode()
            & 0o777;
        assert_eq!(mode, 0o600);
        assert_eq!(ConfigFile::load(&dir).servers.len(), 2);
        let _ = fs::remove_dir_all(&dir);
    }
}

#[cfg(test)]
mod appearance_tests {
    use super::*;

    #[test]
    fn appearance_patch_keeps_independent_choices() {
        let current = Appearance {
            mode: "system".into(),
            light_theme: "paper".into(),
            dark_theme: "midnight".into(),
        };
        let next = AppearancePatch {
            light_theme: Some("ivory".into()),
            ..Default::default()
        }
        .apply(&current)
        .unwrap();
        assert_eq!(next.light_theme, "ivory");
        assert_eq!(next.dark_theme, "midnight");
        assert_eq!(next.mode, "system");
        assert!(AppearancePatch {
            mode: Some("auto".into()),
            ..Default::default()
        }
        .apply(&current)
        .is_err());
        assert!(AppearancePatch {
            dark_theme: Some("bad id".into()),
            ..Default::default()
        }
        .apply(&current)
        .is_err());
    }

    #[test]
    fn invalid_appearance_preserves_other_saved_configuration() {
        let dir =
            std::env::temp_dir().join(format!("hylo-appearance-invalid-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        let mut original = ConfigFile::default();
        let remote = original
            .add_remote(
                "Saved vault",
                "https://vault.example",
                Some("test-key".into()),
            )
            .unwrap();
        original.active_id = remote.id;
        original.auto_start_server = false;
        original.notify.sound_enabled = false;
        let mut value = serde_json::to_value(&original).unwrap();
        for appearance in [
            serde_json::Value::Null,
            serde_json::json!({"mode": "light", "lightTheme": null}),
            serde_json::json!({"mode": 42}),
            serde_json::json!({"mode": "unknown"}),
            serde_json::json!({"lightTheme": "bad id"}),
        ] {
            value["appearance"] = appearance;
            fs::write(config_path(&dir), serde_json::to_vec(&value).unwrap()).unwrap();
            let loaded = ConfigFile::load(&dir);
            assert_eq!(loaded, original);
            loaded.save(&dir).unwrap();
            assert_eq!(ConfigFile::load(&dir), original);
        }
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn legacy_mode_migrates_and_serializes_only_the_new_model() {
        let dir =
            std::env::temp_dir().join(format!("hylo-appearance-migrate-{}", std::process::id()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(config_path(&dir), r#"{"theme":"dark","themeSeed":"old"}"#).unwrap();
        let mut config = ConfigFile::load(&dir);
        assert_eq!(config.appearance.mode, "dark");
        assert_eq!(config.appearance.light_theme, "default-light");
        config.appearance.light_theme = "unavailable-light".into();
        config.save(&dir).unwrap();
        let loaded = ConfigFile::load(&dir);
        assert_eq!(loaded.appearance.light_theme, "unavailable-light");
        let raw: serde_json::Value =
            serde_json::from_str(&fs::read_to_string(config_path(&dir)).unwrap()).unwrap();
        assert!(raw.get("theme").is_none());
        assert!(raw.get("themeSeed").is_none());
        fs::remove_dir_all(dir).unwrap();
    }
}
