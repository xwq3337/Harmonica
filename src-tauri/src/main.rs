#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod audio;
mod playback;
mod synth;

use audio::Audio;
use playback::{Event, Timeline};
use synth::Command;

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

#[tauri::command]
fn save_score(app: tauri::AppHandle, title: String, svg: String) -> Result<String, String> {
    use std::io::{ErrorKind, Write};
    use tauri::Manager;

    let folder = app.path().download_dir().map_err(|e| e.to_string())?;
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
        .invoke_handler(tauri::generate_handler![
            audio_status,
            start_note,
            release_note,
            release_manual,
            set_tuning,
            play_sequence,
            stop_sequence,
            save_score,
        ])
        .run(tauri::generate_context!())
        .expect("口琴启动失败");
}
