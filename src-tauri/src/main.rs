#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod audio;
mod playback;
mod synth;

use audio::Audio;
use playback::{Event, Timeline};
use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Mutex;
use synth::Command;
use tauri::Manager;

#[tauri::command]
fn audio_status(audio: tauri::State<'_, Audio>) -> Result<(), String> {
    audio.status()
}

#[tauri::command]
fn start_note(
    audio: tauri::State<'_, Audio>,
    key: u8,
    accidental: i8,
    octave: i8,
    tonic: Option<i8>,
) -> Result<(), String> {
    audio.send(playback::note(
        key,
        accidental,
        octave,
        tonic.unwrap_or_default(),
    )?)
}

#[tauri::command]
fn release_note(audio: tauri::State<'_, Audio>, key: u8) -> Result<(), String> {
    audio.send(playback::release(key)?)
}

#[tauri::command]
fn release_manual(audio: tauri::State<'_, Audio>) -> Result<(), String> {
    audio.send(Command::ReleaseManual)
}

#[tauri::command]
fn set_tuning(
    audio: tauri::State<'_, Audio>,
    transpose: i8,
    half_step: bool,
) -> Result<(), String> {
    audio.send(playback::tune(transpose, half_step))
}

#[tauri::command]
fn play_sequence(audio: tauri::State<'_, Audio>, events: Vec<Event>) -> Result<(), String> {
    audio.play(Timeline::new(events)?)
}

#[tauri::command]
fn stop_sequence(audio: tauri::State<'_, Audio>) -> Result<(), String> {
    audio.play(Timeline::default())
}

// Each preview receives the opening selection and recordings. Built-in scores
// are already bundled with the webview and need no IPC transfer.
type Previews = Mutex<HashMap<String, String>>;

// Register the snapshot before the webview loads, including for unsaved recordings.
// Creating a WebView2 window from a synchronous command can deadlock on Windows.
#[tauri::command]
async fn open_score(
    window: tauri::WebviewWindow,
    title: String,
    snapshot: String,
) -> Result<(), String> {
    static NEXT_ID: AtomicUsize = AtomicUsize::new(1);
    if window.label() != "main" {
        return Err("请从曲谱跟练打开乐谱".into());
    }
    let label = format!("score-{}", NEXT_ID.fetch_add(1, Ordering::Relaxed));
    let previews = window.state::<Previews>();
    let caption = format!("{title} · 乐谱");
    previews.lock().unwrap().insert(label.clone(), snapshot);
    let result = tauri::WebviewWindowBuilder::new(
        window.app_handle(),
        &label,
        tauri::WebviewUrl::App("index.html".into()),
    )
    .title(caption)
    .decorations(false)
    .shadow(false)
    .transparent(true)
    .inner_size(640.0, 360.0)
    .min_inner_size(360.0, 150.0)
    .build();
    if let Err(error) = result {
        previews.lock().unwrap().remove(&label);
        return Err(error.to_string());
    }
    Ok(())
}

#[tauri::command]
fn score_preview(window: tauri::WebviewWindow) -> Result<String, String> {
    window
        .state::<Previews>()
        .lock()
        .unwrap()
        .get(window.label())
        .cloned()
        .ok_or_else(|| "找不到当前乐谱".into())
}

#[tauri::command]
fn save_score(window: tauri::WebviewWindow, title: String, svg: String) -> Result<String, String> {
    use std::io::{ErrorKind, Write};

    if !window
        .state::<Previews>()
        .lock()
        .unwrap()
        .contains_key(window.label())
    {
        return Err("请从乐谱窗口下载".into());
    }
    let folder = window.path().download_dir().map_err(|e| e.to_string())?;
    let name: String = title
        .chars()
        .filter(|c| c.is_alphanumeric() || matches!(*c, ' ' | '-' | '_'))
        .take(60)
        .collect();
    let name = if name.trim().is_empty() {
        "口琴简谱"
    } else {
        name.trim()
    };
    for i in 0..1000 {
        let file = if i == 0 {
            format!("{name}.svg")
        } else {
            format!("{name} ({i}).svg")
        };
        match std::fs::File::create_new(folder.join(&file)) {
            Ok(mut output) => {
                output
                    .write_all(svg.as_bytes())
                    .map_err(|e| e.to_string())?;
                return Ok(file);
            }
            Err(e) if e.kind() == ErrorKind::AlreadyExists => continue,
            Err(e) => return Err(e.to_string()),
        }
    }
    Err("同名文件过多".into())
}

fn main() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder.menu(|app| {
        use tauri::menu::{MenuBuilder, SubmenuBuilder};

        let application = SubmenuBuilder::new(app, "口琴")
            .hide_with_text("隐藏口琴")
            .quit_with_text("退出口琴")
            .build()?;
        let window = SubmenuBuilder::new(app, "窗口")
            .minimize_with_text("最小化")
            .close_window_with_text("关闭窗口")
            .build()?;
        MenuBuilder::new(app)
            .items(&[&application, &window])
            .build()
    });

    builder
        .manage(Audio::start())
        .manage(Previews::default())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if window.label() == "main" {
                    // A score window can outlive the player and its stop button.
                    let audio = window.state::<Audio>();
                    let _ = audio.play(Timeline::default());
                    let _ = audio.send(Command::ReleaseManual);
                } else {
                    window
                        .state::<Previews>()
                        .lock()
                        .unwrap()
                        .remove(window.label());
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            audio_status,
            start_note,
            release_note,
            release_manual,
            set_tuning,
            play_sequence,
            stop_sequence,
            open_score,
            score_preview,
            save_score,
        ])
        .run(tauri::generate_context!())
        .expect("口琴启动失败");
}
