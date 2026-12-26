use tauri::Manager;

#[tauri::command]
fn app_version() -> &'static str { env!("CARGO_PKG_VERSION") }

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(
            tauri_plugin_global_shortcut::Builder::new()
                .with_handler(|app, _, event| {
                    if event.state == tauri_plugin_global_shortcut::ShortcutState::Pressed {
                        if let Some(window) = app.get_webview_window("main") {
                            if let Err(error) = window.unminimize() {
                                eprintln!("Glyph konnte nicht wiederhergestellt werden: {error}");
                            }
                            if let Err(error) = window.show() {
                                eprintln!("Glyph-Fenster konnte nicht angezeigt werden: {error}");
                            }
                            if let Err(error) = window.set_focus() {
                                eprintln!("Glyph-Fenster konnte nicht fokussiert werden: {error}");
                            }
                        } else {
                            eprintln!("Das Glyph-Hauptfenster wurde nicht gefunden.");
                        }
                    }
                })
                .build(),
        )
        .setup(|app| {
            use tauri_plugin_global_shortcut::GlobalShortcutExt;
            app.global_shortcut().register("Ctrl+Shift+Space")?;
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![app_version])
        .run(tauri::generate_context!())
        .expect("Fehler beim Starten von Glypha");
}
