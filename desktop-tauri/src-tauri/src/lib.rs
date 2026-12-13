mod agent_setup;
mod brand;
mod cli;
mod commands;
mod config;
mod local;
mod locale;
mod nav;
mod notify;
mod onboarding;
mod presence;
mod remote;
mod server;
mod share;
mod servers;
mod session;
mod shell_path;
mod vault_setup;
mod window_size;
mod zoom;

use std::sync::atomic::Ordering;
use std::sync::Mutex;

use tauri::{Manager, RunEvent, WebviewUrl, WebviewWindowBuilder, WindowEvent};

use crate::commands::ShellState;
use crate::config::ConfigFile;

const INIT_SCRIPT: &str = include_str!("shim.js");

pub fn run() {
    let mut builder = tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_notification::init())
        // Its link script cancels every target=_blank click for an IPC call that remote
        // pages may not make; links take the webview's own path to allow_url instead.
        .plugin(tauri_plugin_opener::Builder::new().open_js_links_on_click(false).build())
        .plugin(window_state());

    builder = builder
        .invoke_handler(commands::invoke_handler())
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            let _ = std::fs::create_dir_all(&data_dir);
            let archive = bundled_archive(app.handle());
            let mut config = ConfigFile::load(&data_dir);
            if onboarding::should_start(&data_dir) {
                config.onboarding.pending = true;
                config.appearance.mode = "light".into();
                let _ = config.save(&data_dir);
            }
            let theme = config::theme_choice(&config.appearance.mode);
            let logo_json = serde_json::to_string(&config.logo)?;
            let appearance_json = serde_json::to_string(&config.appearance)?;
            let compact = config.onboarding.pending;
            onboarding::STARTED_COMPACT.store(compact, Ordering::Relaxed);
            app.manage(ShellState {
                data_dir: data_dir.clone(),
                config: Mutex::new(config),
                local: local::LocalServer::new(data_dir.clone(), archive),
                connected_url: Mutex::new(None),
                landing: Mutex::new(None),
                notifiers: Mutex::new(std::collections::HashMap::new()),
            });
            servers::sync_notifiers(app.handle());

            install_menu(app.handle())?;

            let script = format!(
                "window.__HYLO_PLATFORM__=\"{}\";\nwindow.__HYLO_APPEARANCE__={appearance_json};\nwindow.__HYLO_LOGO__={logo_json};\n{INIT_SCRIPT}",
                platform_name()
            );
            let main_size = window_size::launch_main_size(app.handle());
            let handle = app.handle().clone();
            let popup = handle.clone();
            let mut window =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                    .title("Hylo")
                    .theme(theme)
                    .initialization_script(script)
                    // Default handler returns true and never forwards the drag to
                    // WKWebView, so an in-page drop never reaches a sidebar folder.
                    .disable_drag_drop_handler()
                    .on_navigation(move |url| session::allow_url(&handle, url))
                    .on_new_window(move |url, _features| {
                        session::open_external(&popup, url.as_str());
                        tauri::webview::NewWindowResponse::Deny
                    });

            window = if compact {
                let (w, h) = onboarding::compact_size(main_size);
                window
                    .inner_size(w, h)
                    .resizable(false)
                    .maximizable(false)
                    .center()
            } else {
                let (w, h) = main_size;
                let (min_w, min_h) = window_size::MAIN_MIN_SIZE;
                window.inner_size(w, h).min_inner_size(min_w, min_h).center()
            };
            #[cfg(target_os = "macos")]
            {
                window = window
                    .transparent(true)
                    .title_bar_style(tauri::TitleBarStyle::Overlay)
                    .hidden_title(true)
                    .traffic_light_position(tauri::LogicalPosition::new(10.0, 20.0));
            }
            #[cfg(not(target_os = "macos"))]
            {
                window = window.background_color(tauri::window::Color(0x18, 0x19, 0x1e, 255));
            }
            #[cfg(debug_assertions)]
            {
                window = window.devtools(true);
            }

            let window = window.build()?;
            if !compact {
                // The window-state plugin restores from a main-thread task queued by
                // build(); queuing behind it checks the restored size, not ours.
                let restored = window.clone();
                let _ = window.run_on_main_thread(move || window_size::keep_on_screen(&restored));
            }
            #[cfg(target_os = "macos")]
            {
                let _ = window.set_effects(
                    tauri::window::EffectsBuilder::new()
                        .effects([tauri::window::Effect::Sidebar])
                        .state(tauri::window::EffectState::Active)
                        .build(),
                );
                window.with_webview(|webview| {
                    use objc2_app_kit::{NSColor, NSWindow};

                    let native = unsafe { &*(webview.ns_window() as *const NSWindow) };
                    // Preserve the system rim highlight without making WKWebView opaque.
                    native.setBackgroundColor(Some(&NSColor::windowBackgroundColor()));
                    native.setOpaque(true);
                })?;
                let win_tl = window.clone();
                let _ = window.run_on_main_thread(move || compact_traffic_lights(&win_tl));
            }
            #[cfg(not(target_os = "macos"))]
            {
                let _ = window;
            }

            let app_handle = app.handle().clone();
            // After the window exists, so the notification permission prompt has
            // an app to attach to.
            notify::install(&app_handle);
            #[cfg(target_os = "macos")]
            watch_app_activation(app_handle.clone());
            session::start_heartbeat(app_handle.clone());
            let install = local::hold_for_install(&app_handle);
            tauri::async_runtime::spawn(local::install_on_launch(app_handle, install));
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(target_os = "macos")]
            if matches!(event, WindowEvent::Resized(_)) {
                if let Some(wv) = window.app_handle().get_webview_window(window.label()) {
                    compact_traffic_lights(&wv);
                }
            }
            if let WindowEvent::CloseRequested { api, .. } = event {
                #[cfg(target_os = "macos")]
                if window.label() == "main" {
                    let _ = window.hide();
                    api.prevent_close();
                }
                #[cfg(not(target_os = "macos"))]
                let _ = (window, api);
            }
        });

    builder
        .build(tauri::generate_context!())
        .expect("error while running Hylo")
        .run(|app, event| {
            if let RunEvent::Ready = event {
                if let Ok(logo) = app.state::<ShellState>().read_config(|cfg| cfg.logo) {
                    if let Err(error) = brand::apply(logo, || Ok(())) {
                        eprintln!("Could not apply logo: {error}");
                    }
                }
            }
            if let RunEvent::Reopen { .. } = event {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.show();
                    let _ = window.set_focus();
                }
            }
        });
}

#[cfg(target_os = "macos")]
const TRAFFIC_LIGHT_REST_ALPHA: f64 = 0.32;

#[cfg(target_os = "macos")]
fn compact_traffic_lights(window: &tauri::WebviewWindow) {
    use objc2::msg_send;
    use objc2::runtime::AnyObject;
    use objc2_app_kit::NSWindow;
    use objc2_foundation::{NSPoint, NSRect, NSSize};

    let Ok(ptr) = window.ns_window() else { return };
    unsafe {
        let ns = &*(ptr as *const NSWindow);
        // Render classic 12px compact traffic lights (8 + 48 + 8 = 64px) for the 64px collapsed rail.
        let mut base_y: Option<f64> = None;
        for (i, kind) in [0usize, 1, 2].iter().enumerate() {
            let btn: *mut AnyObject = msg_send![ns, standardWindowButton: *kind];
            if btn.is_null() { continue; }
            let frame: NSRect = msg_send![btn, frame];
            let bounds: NSRect = msg_send![btn, bounds];
            let orig_w = if bounds.size.width > 12.5 { bounds.size.width } else { frame.size.width.max(14.0) };
            let orig_h = if bounds.size.height > 12.5 { bounds.size.height } else { frame.size.height.max(14.0) };
            let y = *base_y.get_or_insert(frame.origin.y + (frame.size.height - 12.0) / 2.0);
            let next = NSRect::new(
                NSPoint::new(8.0 + (i as f64) * 18.0, y),
                NSSize::new(12.0, 12.0),
            );
            let _: () = msg_send![btn, setFrame: next];
            let _: () = msg_send![btn, setBoundsSize: NSSize::new(orig_w, orig_h)];
            let _: () = msg_send![btn, setAlphaValue: TRAFFIC_LIGHT_REST_ALPHA];
        }
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn set_traffic_lights_hover(window: &tauri::WebviewWindow, hovered: bool) {
    use objc2::msg_send;
    use objc2::runtime::AnyObject;
    use objc2_app_kit::{NSAnimationContext, NSWindow};

    let alpha = if hovered { 1.0_f64 } else { TRAFFIC_LIGHT_REST_ALPHA };
    let win = window.clone();
    let _ = window.run_on_main_thread(move || {
        let Ok(ptr) = win.ns_window() else { return };
        unsafe {
            let ns = &*(ptr as *const NSWindow);
            NSAnimationContext::beginGrouping();
            let ctx = NSAnimationContext::currentContext();
            ctx.setDuration(0.14);
            for kind in [0usize, 1, 2] {
                let btn: *mut AnyObject = msg_send![ns, standardWindowButton: kind];
                if btn.is_null() { continue; }
                let anim: *mut AnyObject = msg_send![btn, animator];
                let _: () = msg_send![anim, setAlphaValue: alpha];
            }
            NSAnimationContext::endGrouping();
        }
    });
}

#[cfg(not(target_os = "macos"))]
pub(crate) fn set_traffic_lights_hover(_window: &tauri::WebviewWindow, _hovered: bool) {}

#[cfg(target_os = "macos")]
fn watch_app_activation(app: tauri::AppHandle) {
    use std::ptr::NonNull;

    use block2::RcBlock;
    use objc2_app_kit::NSApplicationDidBecomeActiveNotification;
    use objc2_foundation::{NSNotification, NSNotificationCenter, NSOperationQueue};

    let queue = NSOperationQueue::mainQueue();
    let center = NSNotificationCenter::defaultCenter();
    let block = RcBlock::new(move |_note: NonNull<NSNotification>| {
        // ⌘-Tab activates the app without Reopen. A window hidden by the
        // close button stays hidden unless we show it here.
        show_main_if_hidden(&app);
    });
    let name = unsafe { NSApplicationDidBecomeActiveNotification };
    let observer = unsafe {
        center.addObserverForName_object_queue_usingBlock(Some(name), None, Some(&queue), &block)
    };
    // Dropping the token removes the observer.
    std::mem::forget(observer);
}

#[cfg(target_os = "macos")]
fn show_main_if_hidden(app: &tauri::AppHandle) {
    use tauri::Manager;
    let Some(window) = app.get_webview_window("main") else {
        return;
    };
    if window.is_visible().unwrap_or(true) {
        return;
    }
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}

/// Remembers where and how big the main window was. Visibility is left out:
/// on macOS closing only hides the window, and it must come back shown.
fn window_state() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    use tauri_plugin_window_state::StateFlags;
    tauri_plugin_window_state::Builder::new()
        .with_state_flags(
            StateFlags::SIZE
                | StateFlags::POSITION
                | StateFlags::MAXIMIZED
                | StateFlags::FULLSCREEN,
        )
        .map_label(|label| {
            if onboarding::STARTED_COMPACT.load(Ordering::Relaxed) {
                onboarding::COMPACT_STATE_LABEL
            } else {
                label
            }
        })
        .with_filter(|label| label != onboarding::COMPACT_STATE_LABEL)
        .build()
}

fn platform_name() -> &'static str {
    if cfg!(target_os = "macos") {
        "darwin"
    } else if cfg!(windows) {
        "win32"
    } else {
        "linux"
    }
}

fn bundled_archive(app: &tauri::AppHandle) -> Option<std::path::PathBuf> {
    let name = if cfg!(windows) {
        "hylo.zip"
    } else {
        "hylo.tar.gz"
    };
    let path = app.path().resource_dir().ok()?.join("cli").join(name);
    path.exists().then_some(path)
}

// Page-owned shortcuts the user can rebind get no accelerator, so the menu never shows a stale key.
// The page sees a key first and a menu accelerator only fires when it declines the event.
#[cfg(target_os = "macos")]
fn install_menu(app: &tauri::AppHandle) -> tauri::Result<()> {
    use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};

    let item =
        |id: &str, text: &str, accel: Option<&str>| MenuItem::with_id(app, id, text, true, accel);
    let sep = || PredefinedMenuItem::separator(app);

    let app_menu = Submenu::with_items(
        app,
        "Hylo",
        true,
        &[
            &PredefinedMenuItem::about(app, None, None)?,
            &sep()?,
            &item("open-settings", "Settings…", Some("Cmd+,"))?,
            &sep()?,
            &PredefinedMenuItem::services(app, None)?,
            &sep()?,
            &PredefinedMenuItem::hide(app, None)?,
            &PredefinedMenuItem::hide_others(app, None)?,
            &PredefinedMenuItem::show_all(app, None)?,
            &sep()?,
            &PredefinedMenuItem::quit(app, None)?,
        ],
    )?;
    let file = Submenu::with_items(
        app,
        "File",
        true,
        &[
            &item("new-note", "New Note", None)?,
            &sep()?,
            &item("close-tab", "Close Tab", None)?,
            &PredefinedMenuItem::close_window(app, None)?,
        ],
    )?;
    let edit = Submenu::with_items(
        app,
        "Edit",
        true,
        &[
            &item("undo", "Undo", Some("Cmd+Z"))?,
            &item("redo", "Redo", Some("Cmd+Shift+Z"))?,
            &sep()?,
            &PredefinedMenuItem::cut(app, None)?,
            &PredefinedMenuItem::copy(app, None)?,
            &PredefinedMenuItem::paste(app, None)?,
            &PredefinedMenuItem::select_all(app, None)?,
            &sep()?,
            &item("find", "Find", Some("Cmd+F"))?,
        ],
    )?;
    let view = Submenu::with_items(
        app,
        "View",
        true,
        &[
            &item("toggle-search", "Search", Some("Cmd+K"))?,
            &sep()?,
            &item("toggle-sidebar", "Toggle Sidebar", None)?,
            &item("expand-editor", "Toggle Note List", None)?,
            &item("toggle-ai", "Toggle AI Companion", None)?,
            &item("reading-mode", "Reading Mode", None)?,
            &item("preview-panel", "Preview & Share", None)?,
            &sep()?,
            &item("refresh", "Refresh", Some("Cmd+R"))?,
        ],
    )?;
    let window_menu = Submenu::with_items(
        app,
        "Window",
        true,
        &[
            &PredefinedMenuItem::minimize(app, None)?,
            &item("zoom", "Zoom", None)?,
            &sep()?,
            &PredefinedMenuItem::fullscreen(app, None)?,
            &sep()?,
            &PredefinedMenuItem::bring_all_to_front(app, None)?,
        ],
    )?;
    let help = Submenu::with_items(
        app,
        "Help",
        true,
        &[
            &item("help-site", "Hylo on GitHub", None)?,
            &item("help-issue", "Report an Issue", None)?,
        ],
    )?;
    let menu = Menu::with_items(app, &[&app_menu, &file, &edit, &view, &window_menu, &help])?;
    app.set_menu(menu)?;
    window_menu.set_as_windows_menu_for_nsapp()?;
    help.set_as_help_menu_for_nsapp()?;

    app.on_menu_event(|app, event| {
        let id = event.id().0.as_str();
        let link = match id {
            "help-site" => Some("https://github.com/skoowoo/hylo"),
            "help-issue" => Some("https://github.com/skoowoo/hylo/issues"),
            _ => None,
        };
        if let Some(url) = link {
            session::open_external(app, url);
            return;
        }
        let Some(window) = app.get_webview_window("main") else {
            return;
        };
        let script = match id {
            "zoom" => return zoom::toggle(&window),
            // Pages without the editor still have native fields to undo in.
            "undo" => "window.__hyloUndo ? __hyloUndo() : document.execCommand('undo')".to_string(),
            "redo" => "window.__hyloRedo ? __hyloRedo() : document.execCommand('redo')".to_string(),
            _ => format!("window.__hyloHotkeys && window.__hyloHotkeys.run({id:?})"),
        };
        let _ = window.eval(script);
    });
    Ok(())
}

// Elsewhere the webview handles editing keys itself, and a menu bar holding
// only Edit would clash with the app's own chrome.
#[cfg(not(target_os = "macos"))]
fn install_menu(_app: &tauri::AppHandle) -> tauri::Result<()> {
    Ok(())
}
