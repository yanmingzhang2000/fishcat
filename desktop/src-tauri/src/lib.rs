use mouse_position::mouse_position::Mouse;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{
    AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow, Wry,
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
};
use tauri_plugin_autostart::{MacosLauncher, ManagerExt};
use tauri_plugin_opener::OpenerExt;

#[derive(Clone, serde::Serialize)]
struct ScreenLayout {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    scale: f64,
}

#[derive(Clone, serde::Serialize)]
struct MonitorLayout {
    x: i32,
    y: i32,
    width: u32,
    height: u32,
    scale: f64,
}

fn read_screen_layout(window: &WebviewWindow) -> Option<ScreenLayout> {
    let position = window.outer_position().ok()?;
    let size = window.inner_size().ok()?;
    Some(ScreenLayout {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        scale: window.scale_factor().unwrap_or(1.0),
    })
}

fn fit_to_virtual_desktop(window: &WebviewWindow) -> Option<ScreenLayout> {
    let monitors = window.available_monitors().ok()?;
    if monitors.is_empty() {
        return read_screen_layout(window);
    }

    let mut left = i64::MAX;
    let mut top = i64::MAX;
    let mut right = i64::MIN;
    let mut bottom = i64::MIN;

    for monitor in monitors {
        let position = monitor.position();
        let size = monitor.size();
        left = left.min(position.x as i64);
        top = top.min(position.y as i64);
        right = right.max(position.x as i64 + size.width as i64);
        bottom = bottom.max(position.y as i64 + size.height as i64);
    }

    let x = left.clamp(i32::MIN as i64, i32::MAX as i64) as i32;
    let y = top.clamp(i32::MIN as i64, i32::MAX as i64) as i32;
    let width = (right - left).clamp(1, u32::MAX as i64) as u32;
    let height = (bottom - top).clamp(1, u32::MAX as i64) as u32;

    let _ = window.set_position(PhysicalPosition::new(x, y));
    let _ = window.set_size(PhysicalSize::new(width, height));

    Some(ScreenLayout {
        x,
        y,
        width,
        height,
        scale: window.scale_factor().unwrap_or(1.0),
    })
}

#[tauri::command]
fn get_screen_layout(window: WebviewWindow) -> Option<ScreenLayout> {
    read_screen_layout(&window)
}

#[tauri::command]
fn get_primary_monitor_layout(window: WebviewWindow) -> Option<MonitorLayout> {
    let monitor = window.primary_monitor().ok().flatten()?;
    let position = monitor.position();
    let size = monitor.size();
    Some(MonitorLayout {
        x: position.x,
        y: position.y,
        width: size.width,
        height: size.height,
        scale: window.scale_factor().unwrap_or(1.0),
    })
}

#[tauri::command]
fn fit_screens(window: WebviewWindow) -> Option<ScreenLayout> {
    fit_to_virtual_desktop(&window)
}

#[tauri::command]
fn set_click_through(window: WebviewWindow, enabled: bool) {
    let _ = window.set_ignore_cursor_events(enabled);
}

#[tauri::command]
fn hide_window(app: AppHandle, window: WebviewWindow) {
    let _ = window.hide();
    set_summon_hidden(&app, true);
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    graceful_exit(&app);
}

// 优雅退出：先摘除 rdev 全局钩子，清理 Tauri 状态，
// 并启动 2 秒强制退出看门狗，防止 WebView2 收尾卡死阻塞系统重启/关机。
fn graceful_exit(app: &AppHandle) {
    app.cleanup_before_exit();
    std::thread::spawn(|| {
        std::thread::sleep(std::time::Duration::from_secs(2));
        std::process::exit(0);
    });
    app.exit(0);
}

struct TrayState {
    summon: MenuItem<Wry>,
}

struct StartupState {
    frontend_ready: AtomicBool,
}

fn set_summon_hidden(app: &AppHandle, hidden: bool) {
    if let Some(state) = app.try_state::<TrayState>() {
        let _ = state
            .summon
            .set_text(if hidden { "叫猫回来" } else { "躲起来" });
    }
}

fn frontend_is_ready(app: &AppHandle) -> bool {
    app.try_state::<StartupState>()
        .is_some_and(|state| state.frontend_ready.load(Ordering::Acquire))
}

fn show_main_window(app: &AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = fit_to_virtual_desktop(&window);
        let _ = window.show();
        set_summon_hidden(app, false);
    }
}

#[tauri::command]
fn frontend_ready(app: AppHandle, window: WebviewWindow) {
    if let Some(state) = app.try_state::<StartupState>() {
        state.frontend_ready.store(true, Ordering::Release);
    }
    let _ = fit_to_virtual_desktop(&window);
    let _ = window.show();
    set_summon_hidden(&app, false);
}

fn spawn_startup_watchdog(app: AppHandle) {
    std::thread::spawn(move || {
        std::thread::sleep(std::time::Duration::from_secs(10));
        if frontend_is_ready(&app) {
            return;
        }

        // 冷启动时 WebView2 偶尔会在内部页面就绪前返回错误页。窗口此时仍然隐藏，
        // 只重载一次，避免一张错误页覆盖整个桌面。
        if let Some(window) = app.get_webview_window("main") {
            let _ = window.reload();
        }
    });
}

fn save_path(app: &AppHandle) -> Option<std::path::PathBuf> {
    let dir = app.path().app_data_dir().ok()?;
    std::fs::create_dir_all(&dir).ok()?;
    Some(dir.join("save.json"))
}

#[tauri::command]
fn load_stats(app: AppHandle) -> Option<serde_json::Value> {
    let path = save_path(&app)?;
    let data = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&data).ok()
}

#[tauri::command]
fn save_stats(
    app: AppHandle,
    hunger: f64,
    mood: f64,
    cx: Option<f64>,
    cy: Option<f64>,
    sz: Option<f64>,
    sk: Option<String>,
    fq: Option<f64>,
    form: Option<String>,
    typing_model: Option<String>,
    companion: Option<serde_json::Value>,
) {
    if let Some(path) = save_path(&app) {
        let t = std::time::SystemTime::now()
            .duration_since(std::time::UNIX_EPOCH)
            .map(|d| d.as_secs())
            .unwrap_or(0);
        let mut data = serde_json::json!({
            "hunger": hunger, "mood": mood,
            "cx": cx, "cy": cy, "sz": sz, "sk": sk, "fq": fq, "form": form, "typingModel": typing_model, "t": t,
        });
        if let Some(companion) = companion {
            if let Some(obj) = data.as_object_mut() {
                obj.insert("companion".to_string(), companion);
            }
        }
        let _ = std::fs::write(path, data.to_string());
    }
}

// ============ 皮肤系统 ============
fn builtin_skins() -> Vec<serde_json::Value> {
    vec![
        serde_json::json!({
            "id": "orange", "name": "橘猫 · 默认",
            "colors": { "body": "#f5a742", "stripe": "#e08a2e", "light": "#ffd28a",
                        "pink": "#ff9eb5", "eye": "#2b1c10", "white": "#fff8ee" }
        }),
        serde_json::json!({
            "id": "grey", "name": "灰猫 · 烟灰",
            "colors": { "body": "#b9bcc9", "stripe": "#8f93a6", "light": "#dfe2ec",
                        "pink": "#f2a7b8", "eye": "#23283b", "white": "#f4f6fb" }
        }),
        serde_json::json!({
            "id": "calico", "name": "三花 · 奶油",
            "colors": { "body": "#f6f1e7", "stripe": "#e8944a", "light": "#ffffff",
                        "pink": "#ff9eb5", "eye": "#3a2a1a", "white": "#fff8ee" }
        }),
        serde_json::json!({
            "id": "black", "name": "黑猫 · 煤球",
            "colors": { "body": "#454550", "stripe": "#2e2e38", "light": "#62626e",
                        "pink": "#ff8fae", "eye": "#ffd76e", "white": "#b9bdc9" }
        }),
        serde_json::json!({
            "id": "cow", "name": "奶牛",
            "colors": { "body": "#f7f7f4", "stripe": "#33333a", "light": "#ffffff",
                        "pink": "#ff8fae", "eye": "#2b2b33", "white": "#f7f7f4" }
        }),
        serde_json::json!({
            "id": "cyber", "name": "赛博咪咪",
            "colors": { "body": "#ff9ecf", "stripe": "#b0509a", "light": "#ffc9e5",
                        "pink": "#ff5ca8", "eye": "#6b2fb3", "white": "#ffe3f2" }
        }),
    ]
}

/// 内置皮肤 + %APPDATA%/fishcat/skins/*.json 自定义皮肤
fn collect_skins(app: &AppHandle) -> Vec<serde_json::Value> {
    let mut out = builtin_skins();
    if let Ok(dir) = app.path().app_data_dir().map(|d| d.join("skins")) {
        if let Ok(rd) = std::fs::read_dir(dir) {
            for e in rd.flatten() {
                let p = e.path();
                let is_json = p.extension().map(|x| x == "json").unwrap_or(false);
                if is_json {
                    if let Ok(txt) = std::fs::read_to_string(&p) {
                        if let Ok(v) = serde_json::from_str::<serde_json::Value>(&txt) {
                            out.push(v);
                        }
                    }
                }
            }
        }
    }
    out
}

#[tauri::command]
fn list_skins(app: AppHandle) -> Vec<serde_json::Value> {
    collect_skins(&app)
}

// ============ 开机自启 ============
#[tauri::command]
fn set_autostart(app: AppHandle, enable: bool) -> Result<(), String> {
    let al = app.autolaunch();
    if enable {
        al.enable().map_err(|e| e.to_string())
    } else {
        al.disable().map_err(|e| e.to_string())
    }
}

#[tauri::command]
fn get_autostart(app: AppHandle) -> bool {
    app.autolaunch().is_enabled().unwrap_or(false)
}

// ============ 感知轮询 ============
fn spawn_mouse_poller(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last: Option<(i32, i32)> = None;
        loop {
            std::thread::sleep(std::time::Duration::from_millis(50));
            let pos = match Mouse::get_mouse_position() {
                Mouse::Position { x, y } => (x, y),
                Mouse::Error => continue,
            };
            if last != Some(pos) {
                last = Some(pos);
                let _ = app.emit("mouse-pos", serde_json::json!({ "x": pos.0, "y": pos.1 }));
            }
        }
    });
}

// rdev 提供的是物理键位，这里转换为浏览器 KeyboardEvent.code 使用的名称。
// 仅发送键位状态，不读取按键字符、输入法内容或剪贴板。
fn key_code(key: rdev::Key) -> Option<&'static str> {
    use rdev::Key;

    Some(match key {
        Key::Alt => "AltLeft",
        Key::AltGr => "AltRight",
        Key::Backspace => "Backspace",
        Key::CapsLock => "CapsLock",
        Key::ControlLeft => "ControlLeft",
        Key::ControlRight => "ControlRight",
        Key::Delete => "Delete",
        Key::DownArrow => "ArrowDown",
        Key::End => "End",
        Key::Escape => "Escape",
        Key::F1 => "F1",
        Key::F2 => "F2",
        Key::F3 => "F3",
        Key::F4 => "F4",
        Key::F5 => "F5",
        Key::F6 => "F6",
        Key::F7 => "F7",
        Key::F8 => "F8",
        Key::F9 => "F9",
        Key::F10 => "F10",
        Key::F11 => "F11",
        Key::F12 => "F12",
        Key::Home => "Home",
        Key::LeftArrow => "ArrowLeft",
        Key::MetaLeft => "MetaLeft",
        Key::MetaRight => "MetaRight",
        Key::PageDown => "PageDown",
        Key::PageUp => "PageUp",
        Key::Return => "Enter",
        Key::RightArrow => "ArrowRight",
        Key::ShiftLeft => "ShiftLeft",
        Key::ShiftRight => "ShiftRight",
        Key::Space => "Space",
        Key::Tab => "Tab",
        Key::UpArrow => "ArrowUp",
        Key::PrintScreen => "PrintScreen",
        Key::ScrollLock => "ScrollLock",
        Key::Pause => "Pause",
        Key::NumLock => "NumLock",
        Key::BackQuote => "Backquote",
        Key::Num1 => "Digit1",
        Key::Num2 => "Digit2",
        Key::Num3 => "Digit3",
        Key::Num4 => "Digit4",
        Key::Num5 => "Digit5",
        Key::Num6 => "Digit6",
        Key::Num7 => "Digit7",
        Key::Num8 => "Digit8",
        Key::Num9 => "Digit9",
        Key::Num0 => "Digit0",
        Key::Minus => "Minus",
        Key::Equal => "Equal",
        Key::KeyQ => "KeyQ",
        Key::KeyW => "KeyW",
        Key::KeyE => "KeyE",
        Key::KeyR => "KeyR",
        Key::KeyT => "KeyT",
        Key::KeyY => "KeyY",
        Key::KeyU => "KeyU",
        Key::KeyI => "KeyI",
        Key::KeyO => "KeyO",
        Key::KeyP => "KeyP",
        Key::LeftBracket => "BracketLeft",
        Key::RightBracket => "BracketRight",
        Key::KeyA => "KeyA",
        Key::KeyS => "KeyS",
        Key::KeyD => "KeyD",
        Key::KeyF => "KeyF",
        Key::KeyG => "KeyG",
        Key::KeyH => "KeyH",
        Key::KeyJ => "KeyJ",
        Key::KeyK => "KeyK",
        Key::KeyL => "KeyL",
        Key::SemiColon => "Semicolon",
        Key::Quote => "Quote",
        Key::BackSlash => "Backslash",
        Key::IntlBackslash => "IntlBackslash",
        Key::KeyZ => "KeyZ",
        Key::KeyX => "KeyX",
        Key::KeyC => "KeyC",
        Key::KeyV => "KeyV",
        Key::KeyB => "KeyB",
        Key::KeyN => "KeyN",
        Key::KeyM => "KeyM",
        Key::Comma => "Comma",
        Key::Dot => "Period",
        Key::Slash => "Slash",
        Key::Insert => "Insert",
        Key::KpReturn => "NumpadEnter",
        Key::KpMinus => "NumpadSubtract",
        Key::KpPlus => "NumpadAdd",
        Key::KpMultiply => "NumpadMultiply",
        Key::KpDivide => "NumpadDivide",
        Key::Kp0 => "Numpad0",
        Key::Kp1 => "Numpad1",
        Key::Kp2 => "Numpad2",
        Key::Kp3 => "Numpad3",
        Key::Kp4 => "Numpad4",
        Key::Kp5 => "Numpad5",
        Key::Kp6 => "Numpad6",
        Key::Kp7 => "Numpad7",
        Key::Kp8 => "Numpad8",
        Key::Kp9 => "Numpad9",
        Key::KpDelete => "NumpadDecimal",
        Key::Function | Key::Unknown(_) => return None,
    })
}

fn mouse_button_name(button: rdev::Button) -> Option<&'static str> {
    match button {
        rdev::Button::Left => Some("left"),
        rdev::Button::Right => Some("right"),
        rdev::Button::Middle => Some("middle"),
        rdev::Button::Unknown(_) => None,
    }
}

fn spawn_input_listener(app: AppHandle) {
    std::thread::spawn(move || {
        let cb = move |event: rdev::Event| match event.event_type {
            rdev::EventType::KeyPress(key) => {
                // 养成猫继续使用原有的粗粒度活动信号。
                let _ = app.emit("input-activity", serde_json::json!({ "kind": "key" }));
                if let Some(code) = key_code(key) {
                    let _ = app.emit(
                        "key-event",
                        serde_json::json!({ "code": code, "down": true }),
                    );
                }
            }
            rdev::EventType::KeyRelease(key) => {
                if let Some(code) = key_code(key) {
                    let _ = app.emit(
                        "key-event",
                        serde_json::json!({ "code": code, "down": false }),
                    );
                }
            }
            rdev::EventType::MouseMove { x, y } => {
                // 高频鼠标移动（8ms 节流）：打字猫拖动需要跟手，50ms 轮询太慢
                thread_local! {
                    static LAST_MOVE: std::cell::Cell<Option<std::time::Instant>> = std::cell::Cell::new(None);
                }
                let should_emit = LAST_MOVE.with(|c| {
                    let now = std::time::Instant::now();
                    let ok = c.get().map(|t| now.duration_since(t).as_millis() >= 8).unwrap_or(true);
                    if ok { c.set(Some(now)); }
                    ok
                });
                if should_emit {
                    let _ = app.emit(
                        "mouse-move",
                        serde_json::json!({ "x": x, "y": y }),
                    );
                }
            }
            rdev::EventType::ButtonPress(button) => {
                let _ = app.emit("input-activity", serde_json::json!({ "kind": "click" }));
                if let Some(name) = mouse_button_name(button) {
                    let _ = app.emit(
                        "mouse-button",
                        serde_json::json!({ "button": name, "down": true }),
                    );
                }
            }
            rdev::EventType::ButtonRelease(button) => {
                if let Some(name) = mouse_button_name(button) {
                    let _ = app.emit(
                        "mouse-button",
                        serde_json::json!({ "button": name, "down": false }),
                    );
                }
            }
            _ => {}
        };
        if let Err(e) = rdev::listen(cb) {
            eprintln!("[fishcat] rdev listen error: {:?}", e);
        }
    });
}
// 右键兜底：某些环境下（被其他全局钩子拦截等）右键事件不会进入低级钩子，
// 这里用按键状态轮询兜底，保证右键菜单始终可用。
fn spawn_right_button_poller(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_down = false;
        loop {
            std::thread::sleep(std::time::Duration::from_millis(30));
            let down = (unsafe { winapi::um::winuser::GetAsyncKeyState(winapi::um::winuser::VK_RBUTTON as i32) } as u16) & 0x8000 != 0;
            if down != last_down {
                last_down = down;
                let _ = app.emit("mouse-button", serde_json::json!({ "button": "right", "down": down }));
            }
        }
    });
}

fn classify_foreground() -> &'static str {
    use winapi::um::winuser::{GetForegroundWindow, GetWindowTextW};
    unsafe {
        let hwnd = GetForegroundWindow();
        if hwnd.is_null() {
            return "normal";
        }
        let mut buf = [0u16; 512];
        let len = GetWindowTextW(hwnd, buf.as_mut_ptr(), 512);
        if len <= 0 {
            return "normal";
        }
        let title = String::from_utf16_lossy(&buf[..len as usize]).to_lowercase();
        let fish = [
            "bilibili",
            "哔哩",
            "youtube",
            "抖音",
            "douyin",
            "网易云",
            "qq音乐",
            "知乎",
            "微博",
            "小红书",
            "淘宝",
            "京东",
            "拼多多",
            "steam",
            "游戏",
            "视频",
            "小说",
            "漫画",
            "追剧",
            "直播",
        ];
        let focus = [
            "visual studio",
            "vs code",
            "code -",
            "windows terminal",
            "powershell",
            "命令提示符",
            "word",
            "excel",
            "powerpoint",
            "outlook",
            "pycharm",
            "idea",
            "webstorm",
            "goland",
            "rustrover",
            "figma",
            "notion",
            "typora",
            "wps",
        ];
        if fish.iter().any(|k| title.contains(k)) {
            "fish"
        } else if focus.iter().any(|k| title.contains(k)) {
            "focus"
        } else {
            "normal"
        }
    }
}

fn spawn_foreground_poller(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last = String::from("start");
        loop {
            std::thread::sleep(std::time::Duration::from_secs(1));
            let mode = classify_foreground();
            if mode != last {
                last = mode.to_string();
                let _ = app.emit("fg-mode", serde_json::json!({ "mode": mode }));
            }
        }
    });
}

const RELEASES_PAGE_URL: &str = "https://github.com/yanmingzhang2000/fishcat/releases/latest";

#[tauri::command]
fn get_app_version(app: AppHandle) -> String {
    app.package_info().version.to_string()
}

#[tauri::command]
fn open_download_page(app: AppHandle) {
    let _ = app.opener().open_url(RELEASES_PAGE_URL, None::<&str>);
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if frontend_is_ready(app) {
                show_main_window(app);
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.set_focus();
                }
            }
        }))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            None,
        ))
        .invoke_handler(tauri::generate_handler![
            set_click_through,
            hide_window,
            quit_app,
            load_stats,
            save_stats,
            list_skins,
            set_autostart,
            get_autostart,
            get_app_version,
            open_download_page,
            get_screen_layout,
            get_primary_monitor_layout,
            fit_screens,
            frontend_ready
        ])
        .setup(|app| {
            app.manage(StartupState {
                frontend_ready: AtomicBool::new(false),
            });

            // ---- 托盘 ----
            let summon = MenuItem::with_id(app, "summon", "躲起来", true, None::<&str>)?;
            let card = MenuItem::with_id(app, "card", "小猫卡片…", true, None::<&str>)?;
            let separator = PredefinedMenuItem::separator(app)?;
            let quit = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;

            let menu = Menu::with_items(app, &[&summon, &card, &separator, &quit])?;
            app.manage(TrayState {
                summon: summon.clone(),
            });

            // 托盘图标使用橘猫头像（icons/tray.png，64x64），替代 Tauri 默认图标
            let tray_icon = tauri::image::Image::from_bytes(include_bytes!("../icons/tray.png"))
                .expect("failed to decode tray icon");
            let _tray = TrayIconBuilder::with_id("main")
                .icon(tray_icon)
                .tooltip("摸鱼喵 FishCat")
                .menu(&menu)
                .on_menu_event(|app, event| {
                    let id = event.id.as_ref().to_string();
                    match id.as_str() {
                        "summon" => {
                            if !frontend_is_ready(app) {
                                if let Some(w) = app.get_webview_window("main") {
                                    let _ = w.reload();
                                }
                                return;
                            }
                            if let Some(w) = app.get_webview_window("main") {
                                match w.is_visible() {
                                    Ok(true) => {
                                        let _ = w.hide();
                                        set_summon_hidden(app, true);
                                    }
                                    _ => {
                                        let _ = w.show();
                                        set_summon_hidden(app, false);
                                        let _ = app.emit(
                                            "tray-cmd",
                                            serde_json::json!({ "cmd": "summon" }),
                                        );
                                    }
                                }
                            }
                        }
                        "quit" => {
                            graceful_exit(app);
                        }
                        other => {
                            let _ = app.emit("tray-cmd", serde_json::json!({ "cmd": other }));
                        }
                    }
                })
                .build(app)?;

            // ---- 主窗口 ----
            let win = app.get_webview_window("main").expect("main window missing");
            let _ = win.set_ignore_cursor_events(true);
            let _ = fit_to_virtual_desktop(&win);

            spawn_mouse_poller(app.handle().clone());
            spawn_input_listener(app.handle().clone());
            spawn_right_button_poller(app.handle().clone());
            spawn_foreground_poller(app.handle().clone());
            spawn_startup_watchdog(app.handle().clone());
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|app, event| match event {
            // 系统重启/关机会销毁所有窗口并触发 ExitRequested：
            // 清理 Tauri 状态，并启动 2 秒强制退出看门狗，
            // 确保进程一定退出，不阻塞系统重启。
            tauri::RunEvent::ExitRequested { .. } => {
                app.cleanup_before_exit();
                std::thread::spawn(|| {
                    std::thread::sleep(std::time::Duration::from_secs(2));
                    std::process::exit(0);
                });
            }
            _ => {}
        });
}
#[cfg(test)]
mod input_event_tests {
    use super::{key_code, mouse_button_name};
    use rdev::{Button, Key};

    #[test]
    fn maps_physical_keys_to_web_codes() {
        assert_eq!(key_code(Key::KeyA), Some("KeyA"));
        assert_eq!(key_code(Key::Num0), Some("Digit0"));
        assert_eq!(key_code(Key::Space), Some("Space"));
        assert_eq!(key_code(Key::ShiftLeft), Some("ShiftLeft"));
        assert_eq!(key_code(Key::BackQuote), Some("Backquote"));
        assert_eq!(key_code(Key::KpDelete), Some("NumpadDecimal"));
    }

    #[test]
    fn ignores_unknown_keys_and_mouse_buttons() {
        assert_eq!(key_code(Key::Unknown(999)), None);
        assert_eq!(mouse_button_name(Button::Unknown(9)), None);
    }

    #[test]
    fn maps_supported_mouse_buttons() {
        assert_eq!(mouse_button_name(Button::Left), Some("left"));
        assert_eq!(mouse_button_name(Button::Right), Some("right"));
        assert_eq!(mouse_button_name(Button::Middle), Some("middle"));
    }
}


