use std::collections::HashMap;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_dialog::DialogExt;

use crate::config::{Appearance, AppearancePatch, ConfigFile, NotifySettings, LOCAL_ID};
use crate::local::{self, LocalServer, ProcessStatus};
use crate::notify::{self, Notifier};
use crate::server::{self, DiagPaths};
use crate::servers;
use crate::session::show_start;

pub struct ShellState {
    pub data_dir: PathBuf,
    pub config: Mutex<ConfigFile>,
    pub local: LocalServer,
    pub connected_url: Mutex<Option<String>>,
    /// Where the next entry into the local server lands, set once by onboarding.
    pub landing: Mutex<Option<String>>,
    /// Notification stream per server id; see servers::sync_notifiers.
    pub notifiers: Mutex<HashMap<String, Notifier>>,
}

impl ShellState {
    pub fn connected(&self) -> Option<String> {
        self.connected_url.lock().ok().and_then(|g| g.clone())
    }

    pub fn read_config<T>(&self, f: impl FnOnce(&ConfigFile) -> T) -> Result<T, String> {
        let cfg = self.config.lock().map_err(|e| e.to_string())?;
        Ok(f(&cfg))
    }

    /// Runs `f` under the config lock and persists only if it succeeds.
    pub fn edit_config<T>(
        &self,
        f: impl FnOnce(&mut ConfigFile) -> Result<T, String>,
    ) -> Result<T, String> {
        let mut cfg = self.config.lock().map_err(|e| e.to_string())?;
        let mut next = cfg.clone();
        let out = f(&mut next)?;
        next.save(&self.data_dir)?;
        *cfg = next;
        Ok(out)
    }

    /// Drop the live server session; the shell goes back to its start page.
    pub fn end_session(&self) {
        if let Ok(mut slot) = self.connected_url.lock() {
            *slot = None;
        }
    }
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct ControlOpts {
    /// The servers view acts in place; the app's own pages are sent back to it.
    #[serde(default)]
    stay: bool,
}

/// Stop and restart answers; the Go settings page reads these fields.
#[derive(Debug, Serialize, Default)]
#[serde(rename_all = "camelCase")]
struct ControlResult {
    ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    reason: Option<&'static str>,
    #[serde(skip_serializing_if = "Option::is_none")]
    error: Option<String>,
}

impl ControlResult {
    fn failed(reason: &'static str, error: String) -> Self {
        Self {
            ok: false,
            reason: Some(reason),
            error: Some(error),
        }
    }
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct PickOpts {
    title: Option<String>,
    default_path: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
struct PickResult {
    canceled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    path: Option<String>,
}

#[derive(Debug, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
struct NotifyPatch {
    text_enabled: Option<bool>,
    sound_enabled: Option<bool>,
    sound: Option<String>,
}

#[tauri::command]
fn get_shell_debug_paths(state: State<ShellState>) -> DiagPaths {
    server::diag_paths(&state.data_dir)
}

#[tauri::command]
fn get_server_process_status(state: State<ShellState>) -> ProcessStatus {
    state.local.status()
}

/// Remote pages may call these too (see capabilities/remote.json); only the
/// shell page and the local server's own pages control this computer's server.
fn may_control(app: &AppHandle) -> bool {
    let state = app.state::<ShellState>();
    match state.connected() {
        None => true,
        Some(url) => state
            .read_config(|cfg| cfg.find(LOCAL_ID).is_some_and(|s| s.url == url))
            .unwrap_or(false),
    }
}

#[tauri::command]
async fn stop_hylo_server(app: AppHandle, opts: Option<ControlOpts>) -> ControlResult {
    if !may_control(&app) {
        return ControlResult::failed("forbidden", "Only this computer's Hylo can stop it.".into());
    }
    let result = match local::stop(&app).await {
        Ok(true) => ControlResult {
            ok: true,
            ..Default::default()
        },
        Ok(false) => {
            ControlResult::failed("no_pid", "No server started by this app is running.".into())
        }
        Err(e) => ControlResult::failed("stop_failed", e),
    };
    if !opts.unwrap_or_default().stay {
        show_start(&app);
    }
    result
}

#[tauri::command]
async fn restart_hylo_server(app: AppHandle, opts: Option<ControlOpts>) -> ControlResult {
    if !may_control(&app) {
        return ControlResult::failed(
            "forbidden",
            "Only this computer's Hylo can restart it.".into(),
        );
    }
    let result = match local::restart(&app).await {
        Ok(true) => ControlResult {
            ok: true,
            ..Default::default()
        },
        // Started from the CLI: it picks up the new config when restarted there.
        Ok(false) => ControlResult::failed("no_pid", "Hylo wasn't started by this app.".into()),
        Err(e) => ControlResult::failed(e.code(), e.message()),
    };
    if result.ok && !opts.unwrap_or_default().stay {
        show_start(&app);
    }
    result
}

#[tauri::command(rename_all = "camelCase")]
async fn pick_folder(app: AppHandle, opts: Option<PickOpts>) -> PickResult {
    let opts = opts.unwrap_or_default();
    let mut dialog = app.dialog().file();
    if let Some(title) = opts.title.filter(|s| !s.is_empty()) {
        dialog = dialog.set_title(title);
    } else {
        dialog = dialog.set_title("Select Folder");
    }
    let default_path = opts
        .default_path
        .filter(|s| !s.is_empty())
        .unwrap_or_else(|| {
            std::env::var("HOME")
                .or_else(|_| std::env::var("USERPROFILE"))
                .unwrap_or_else(|_| ".".into())
        });
    dialog = dialog.set_directory(default_path);
    dialog = dialog.set_can_create_directories(true);
    // Callback form: blocking_pick_folder from a sync command deadlocks the main thread.
    let (tx, rx) = tokio::sync::oneshot::channel();
    dialog.pick_folder(move |file| {
        let _ = tx.send(file);
    });
    match rx.await.ok().flatten() {
        Some(file) => match file.into_path() {
            Ok(path) => PickResult {
                canceled: false,
                path: Some(path.display().to_string()),
            },
            Err(file) => PickResult {
                canceled: false,
                path: Some(file.to_string()),
            },
        },
        None => PickResult {
            canceled: true,
            path: None,
        },
    }
}

#[tauri::command]
fn logo_get(state: State<ShellState>) -> Result<crate::brand::LogoVariant, String> {
    state.read_config(|cfg| cfg.logo)
}

#[tauri::command]
fn logo_set(
    app: AppHandle,
    state: State<ShellState>,
    id: String,
) -> Result<crate::brand::LogoVariant, String> {
    let logo = crate::brand::LogoVariant::parse(&id)?;
    crate::brand::apply(logo, || {
        state.edit_config(|cfg| {
            cfg.logo = logo;
            Ok(())
        })
    })?;
    let _ = app.emit("logo-changed", logo);
    Ok(logo)
}

#[tauri::command]
fn appearance_get(state: State<ShellState>) -> Result<Appearance, String> {
    state.read_config(|cfg| cfg.appearance.clone())
}

#[tauri::command]
fn appearance_set(
    app: AppHandle,
    state: State<ShellState>,
    patch: AppearancePatch,
) -> Result<Appearance, String> {
    let appearance = state.edit_config(|cfg| {
        let next = patch.apply(&cfg.appearance)?;
        cfg.appearance = next.clone();
        Ok(next)
    })?;
    let _ = app.emit("appearance-changed", &appearance);
    Ok(appearance)
}

#[tauri::command]
fn appearance_mode(
    app: AppHandle,
    state: State<ShellState>,
    mode: String,
) -> Result<(), String> {
    let theme = crate::config::theme_choice(&mode).ok_or("invalid resolved appearance mode")?;
    let follow_system = state.read_config(|cfg| cfg.appearance.mode == "system")?;
    for window in app.webview_windows().values() {
        window
            .set_theme(if follow_system { None } else { Some(theme) })
            .map_err(|err| err.to_string())?;
    }
    Ok(())
}

// Older servers may still call this bridge; rendering must not persist preferences.
#[tauri::command]
fn set_view_bg_color(app: AppHandle, color: String, theme: String) {
    let _ = color;
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.set_theme(crate::config::theme_choice(&theme));
    }
}

#[tauri::command]
fn toggle_maximize(window: tauri::WebviewWindow) {
    crate::zoom::toggle(&window);
}

#[tauri::command]
fn set_traffic_lights_hover(window: tauri::WebviewWindow, hovered: bool) {
    crate::set_traffic_lights_hover(&window, hovered);
}

#[tauri::command]
fn set_window_button_visibility(_visible: bool) {
    // The Go UI exposes this and never calls it; kept so the shim API stays complete.
}

#[tauri::command]
fn notify_get_settings(state: State<ShellState>) -> NotifySettings {
    state
        .config
        .lock()
        .map(|c| c.notify.clone())
        .unwrap_or_default()
}

#[tauri::command(rename_all = "camelCase")]
fn notify_set_settings(
    state: State<ShellState>,
    settings: NotifyPatch,
) -> Result<NotifySettings, String> {
    let mut cfg = state.config.lock().map_err(|e| e.to_string())?;
    if let Some(v) = settings.text_enabled {
        cfg.notify.text_enabled = v;
    }
    if let Some(v) = settings.sound_enabled {
        cfg.notify.sound_enabled = v;
    }
    if let Some(v) = settings.sound {
        cfg.notify.sound = v;
    }
    let out = cfg.notify.clone();
    cfg.save(&state.data_dir)?;
    Ok(out)
}

#[tauri::command]
fn notify_preview_sound(sound: String) {
    notify::play_sound(&sound);
}

fn write_unique_download(dir: &std::path::Path, filename: &str, bytes: &[u8]) -> Result<String, String> {
    let safe_name = std::path::Path::new(filename)
        .file_name()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty() && *s != "." && *s != "..")
        .unwrap_or("hylo-share.png");
    std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    let mut target = dir.join(safe_name);
    if target.exists() {
        let stem = target
            .file_stem()
            .and_then(|s| s.to_str())
            .unwrap_or("hylo-share")
            .to_string();
        let ext = target
            .extension()
            .and_then(|s| s.to_str())
            .map(|s| format!(".{s}"))
            .unwrap_or_default();
        for n in 1..1000 {
            let candidate = dir.join(format!("{stem} ({n}){ext}"));
            if !candidate.exists() {
                target = candidate;
                break;
            }
        }
    }
    std::fs::write(&target, bytes).map_err(|e| e.to_string())?;
    Ok(target.to_string_lossy().into_owned())
}

#[tauri::command]
fn save_to_downloads(app: AppHandle, filename: String, bytes: Vec<u8>) -> Result<String, String> {
    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    write_unique_download(&dir, &filename, &bytes)
}

static PDF_PREVIEW_GEN: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);
static CARDS_PREVIEW_GEN: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(0);

#[tauri::command]
async fn pdf_preview(
    req: crate::share::pdf::PdfRequest,
) -> Result<crate::share::pdf::PdfPreviewResponse, String> {
    crate::share::pdf::render_preview_coalesced(req, &PDF_PREVIEW_GEN).await
}

#[tauri::command]
async fn pdf_export(
    app: AppHandle,
    req: crate::share::pdf::PdfRequest,
    default_filename: Option<String>,
) -> Result<crate::share::pdf::PdfExportResponse, String> {
    let prep = crate::share::pdf::prepare_pdf(req).await;
    if !prep.cache_misses().is_empty() {
        return Ok(crate::share::pdf::PdfExportResponse {
            path: None,
            cache_misses: prep.cache_misses().to_vec(),
        });
    }

    let raw_name = default_filename.unwrap_or_else(|| "document.pdf".into());
    let base = std::path::Path::new(&raw_name)
        .file_name()
        .and_then(|s| s.to_str())
        .filter(|s| !s.is_empty() && *s != "." && *s != "..")
        .unwrap_or("document.pdf");
    let safe_name = if base.to_ascii_lowercase().ends_with(".pdf") {
        base.to_string()
    } else {
        format!("{base}.pdf")
    };

    let (tx, rx) = tokio::sync::oneshot::channel();
    app.dialog()
        .file()
        .add_filter("PDF", &["pdf"])
        .set_file_name(&safe_name)
        .save_file(move |picked| {
            let _ = tx.send(picked);
        });

    let Some(picked) = rx.await.map_err(|_| "save dialog canceled".to_string())? else {
        return Ok(crate::share::pdf::PdfExportResponse {
            path: None,
            cache_misses: Vec::new(),
        });
    };
    let path = picked
        .into_path()
        .map_err(|e| format!("invalid export path: {e}"))?;
    let bytes = crate::share::pdf::compile_prepared_pdf(prep).await?;
    let write_path = path.clone();
    tokio::task::spawn_blocking(move || std::fs::write(&write_path, &bytes))
        .await
        .map_err(|e| format!("pdf write task failed: {e}"))?
        .map_err(|e| format!("failed to write pdf: {e}"))?;
    Ok(crate::share::pdf::PdfExportResponse {
        path: Some(path.to_string_lossy().into_owned()),
        cache_misses: Vec::new(),
    })
}

#[tauri::command]
async fn cards_preview(
    req: crate::share::cards::CardsRequest,
) -> Result<crate::share::cards::CardsPreviewResponse, String> {
    crate::share::cards::render_preview_coalesced(req, &CARDS_PREVIEW_GEN).await
}

#[tauri::command]
async fn cards_export(
    app: AppHandle,
    req: crate::share::cards::CardsRequest,
    filename_prefix: Option<String>,
) -> Result<crate::share::cards::CardsExportResponse, String> {
    let prep = crate::share::cards::prepare_cards(req).await;
    if !prep.cache_misses().is_empty() {
        return Ok(crate::share::cards::CardsExportResponse {
            paths: Vec::new(),
            cache_misses: prep.cache_misses().to_vec(),
        });
    }

    let dir = app.path().download_dir().map_err(|e| e.to_string())?;
    let pngs = crate::share::cards::compile_prepared_pngs(prep).await?;
    let prefix = filename_prefix
        .as_deref()
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("hylo-share")
        .to_string();

    let paths = tokio::task::spawn_blocking(move || -> Result<Vec<String>, String> {
        let total = pngs.len();
        let mut saved = Vec::with_capacity(total);
        for (idx, bytes) in pngs.into_iter().enumerate() {
            let name = if total > 1 {
                format!("{prefix}-{:02}.png", idx + 1)
            } else {
                format!("{prefix}.png")
            };
            saved.push(write_unique_download(&dir, &name, &bytes)?);
        }
        Ok(saved)
    })
    .await
    .map_err(|e| format!("cards write task failed: {e}"))??;

    Ok(crate::share::cards::CardsExportResponse {
        paths,
        cache_misses: Vec::new(),
    })
}

pub fn invoke_handler() -> impl Fn(tauri::ipc::Invoke<tauri::Wry>) -> bool + Send + Sync + 'static {
    tauri::generate_handler![
        servers::check_server,
        stop_hylo_server,
        get_server_process_status,
        get_shell_debug_paths,
        servers::list_servers,
        servers::add_server,
        servers::update_server,
        servers::remove_server,
        servers::switch_server,
        servers::enter_server,
        servers::probe_servers,
        servers::open_manager,
        restart_hylo_server,
        pick_folder,
        set_view_bg_color,
        logo_get,
        logo_set,
        appearance_get,
        appearance_set,
        appearance_mode,
        set_window_button_visibility,
        notify_get_settings,
        notify_set_settings,
        notify_preview_sound,
        save_to_downloads,
        pdf_preview,
        pdf_export,
        cards_preview,
        cards_export,
        toggle_maximize,
        set_traffic_lights_hover,
        crate::onboarding::onboarding_get,
        crate::onboarding::onboarding_set_step,
        crate::onboarding::onboarding_finish,
        crate::vault_setup::onboarding_vaults,
        crate::vault_setup::onboarding_set_vault,
        crate::shell_path::onboarding_path_needed,
        crate::shell_path::onboarding_add_to_path,
        crate::agent_setup::onboarding_ready,
        crate::agent_setup::onboarding_models,
        crate::agent_setup::onboarding_save_provider,
        crate::agent_setup::onboarding_hello,
        crate::agent_setup::onboarding_create_bot,
    ]
}
