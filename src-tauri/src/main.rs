#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod audio;
mod synth;

use audio::Audio;
use synth::{Command, SCALE};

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
    tonic: Option<u8>,
) -> Result<(), String> {
    let base = SCALE.get(usize::from(key)).ok_or("键位无效")?;
    let tonic = tonic.unwrap_or_default();
    if !(-1..=1).contains(&accidental) || !(-1..=1).contains(&octave) || tonic > 11 {
        return Err("曲谱音高无效".into());
    }

    audio.send(Command::Start {
        slot: key,
        semitones: base + accidental + 12 * octave + tonic as i8,
    })
}

#[tauri::command]
fn release_note(audio: tauri::State<'_, Audio>, key: u8) -> Result<(), String> {
    if usize::from(key) >= SCALE.len() {
        return Err("键位无效".into());
    }
    audio.send(Command::Release(key))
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
    audio.send(Command::Tune(
        transpose.clamp(-12, 12) + i8::from(half_step),
    ))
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
        ])
        .run(tauri::generate_context!())
        .expect("口琴启动失败");
}
