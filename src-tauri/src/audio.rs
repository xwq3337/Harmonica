use std::sync::{Arc, Condvar, Mutex};
use std::thread::{self, JoinHandle};

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, SampleFormat, SizedSample, Stream, StreamConfig};
use crossbeam_queue::ArrayQueue;

use crate::playback::Timeline;
use crate::synth::{Command, Synth};

enum Request {
    Input(Command),
    Play(Timeline),
}

type Requests = Arc<ArrayQueue<Request>>;

type Status = Arc<Mutex<Result<(), String>>>;
type Shutdown = Arc<(Mutex<bool>, Condvar)>;

pub struct Audio {
    commands: Requests,
    status: Status,
    shutdown: Shutdown,
    worker: Option<JoinHandle<()>>,
}

impl Audio {
    pub fn start() -> Self {
        let commands = Arc::new(ArrayQueue::new(256));
        let status = Arc::new(Mutex::new(Err("正在连接音频设备".into())));
        let shutdown = Arc::new((Mutex::new(false), Condvar::new()));

        let worker_commands = Arc::clone(&commands);
        let worker_status = Arc::clone(&status);
        let worker_shutdown = Arc::clone(&shutdown);
        let worker = thread::Builder::new()
            .name("harmonica-audio".into())
            .spawn(move || run(worker_commands, worker_status, worker_shutdown));

        let worker = match worker {
            Ok(worker) => Some(worker),
            Err(error) => {
                eprintln!("音频线程启动失败：{error}");
                *status.lock().unwrap() = Err("音频线程启动失败".into());
                None
            }
        };

        Self {
            commands,
            status,
            shutdown,
            worker,
        }
    }

    pub fn status(&self) -> Result<(), String> {
        self.status.lock().unwrap().clone()
    }

    pub fn send(&self, command: Command) -> Result<(), String> {
        self.enqueue(Request::Input(command))
    }

    pub fn play(&self, timeline: Timeline) -> Result<(), String> {
        self.enqueue(Request::Play(timeline))
    }

    fn enqueue(&self, command: Request) -> Result<(), String> {
        self.commands
            .push(command)
            .map_err(|_| "音频指令过多，请稍后再试".into())
    }
}

impl Drop for Audio {
    fn drop(&mut self) {
        let (stopped, ready) = &*self.shutdown;
        *stopped.lock().unwrap() = true;
        ready.notify_one();
        if let Some(worker) = self.worker.take() {
            let _ = worker.join();
        }
    }
}

fn run(commands: Requests, status: Status, shutdown: Shutdown) {
    let (device, format, config) = match output_config() {
        Ok(output) => output,
        Err(error) => {
            *status.lock().unwrap() = Err(error);
            return;
        }
    };

    let stream_status = Arc::clone(&status);
    let stream = match format {
        SampleFormat::F32 => build_stream::<f32>(&device, &config, commands, stream_status),
        SampleFormat::F64 => build_stream::<f64>(&device, &config, commands, stream_status),
        SampleFormat::I8 => build_stream::<i8>(&device, &config, commands, stream_status),
        SampleFormat::I16 => build_stream::<i16>(&device, &config, commands, stream_status),
        SampleFormat::I32 => build_stream::<i32>(&device, &config, commands, stream_status),
        SampleFormat::I64 => build_stream::<i64>(&device, &config, commands, stream_status),
        SampleFormat::U8 => build_stream::<u8>(&device, &config, commands, stream_status),
        SampleFormat::U16 => build_stream::<u16>(&device, &config, commands, stream_status),
        SampleFormat::U32 => build_stream::<u32>(&device, &config, commands, stream_status),
        SampleFormat::U64 => build_stream::<u64>(&device, &config, commands, stream_status),
        _ => {
            *status.lock().unwrap() = Err("不支持默认音频设备的采样格式".into());
            return;
        }
    };
    let stream = match stream {
        Ok(stream) => stream,
        Err(error) => {
            eprintln!("创建音频流失败：{error}");
            *status.lock().unwrap() = Err("无法创建音频输出流".into());
            return;
        }
    };
    *status.lock().unwrap() = Ok(());
    if let Err(error) = stream.play() {
        eprintln!("启动音频流失败：{error}");
        *status.lock().unwrap() = Err("无法启动音频输出流".into());
        return;
    }

    let (stopped, ready) = &*shutdown;
    drop(ready.wait_while(stopped.lock().unwrap(), |stopped| !*stopped));
    drop(stream);
}

fn output_config() -> Result<(cpal::Device, SampleFormat, StreamConfig), String> {
    let device = cpal::default_host()
        .default_output_device()
        .ok_or("未找到默认音频输出设备")?;
    let config = device.default_output_config().map_err(|error| {
        eprintln!("读取音频设备配置失败：{error}");
        "无法读取默认音频设备配置"
    })?;
    Ok((device, config.sample_format(), config.config()))
}

fn build_stream<T: SizedSample + FromSample<f32>>(
    device: &cpal::Device,
    config: &StreamConfig,
    commands: Requests,
    status: Status,
) -> Result<Stream, cpal::BuildStreamError> {
    let mut synth = Synth::new(config.sample_rate.0);
    let mut timeline = Timeline::default();
    let frames_per_ms = f64::from(config.sample_rate.0) / 1000.0;
    let channels = usize::from(config.channels);

    device.build_output_stream(
        config,
        move |output: &mut [T], _| {
            // Bound the amount of command work each audio callback performs.
            for _ in 0..commands.capacity() {
                let Some(command) = commands.pop() else {
                    break;
                };
                match command {
                    Request::Input(input) => synth.apply(input),
                    Request::Play(next) => {
                        synth.apply(Command::ReleaseManual);
                        timeline = next;
                    }
                }
            }
            for frame in output.chunks_mut(channels) {
                timeline.tick(frames_per_ms, |command| synth.apply(command));
                frame.fill(T::from_sample(synth.next_sample()));
            }
        },
        move |error| {
            eprintln!("音频输出中断：{error}");
            *status.lock().unwrap() = Err("音频输出已中断，请重启应用".into());
        },
        None,
    )
}
