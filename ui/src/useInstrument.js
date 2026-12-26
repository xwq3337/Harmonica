import { beginTake, replay, transcribe } from "./recording.js";
import { playScore } from "./demo.js";
import { createKeys } from "./keys.js";
import { MOUSE, clampTranspose, effectiveTuning, mouseTuning } from "./tuning.js";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { KEY_CODES, KEY_LABELS, SCORES } from "./scores.js";

const invoke = window.__TAURI__?.core.invoke;
const LIBRARY = "harmonica.takes.v1";
function loadTakes() {
  try {
    const saved = JSON.parse(localStorage.getItem(LIBRARY) ?? "[]");
    return saved.filter(take => Array.isArray(take?.events) && take.events.length);
  } catch {
    return [];
  }
}

const INITIAL_ACTIVITY = {
  mode: "idle",
  position: -1,
  rejectedKey: null,
  mistakes: null,
  message: "选择曲目后播放或跟练",
  tone: "idle",
};

function practiceKey(note) {
  const register = note.octave > 0 ? "高八度 " : note.octave < 0 ? "低八度 " : "";
  return register + (note.key === 7 ? "句号或逗号键" : KEY_LABELS[note.key]);
}

export function useInstrument() {
  const [songIndex, setSongIndex] = useState(0);
  const [activity, setActivity] = useState(INITIAL_ACTIVITY);
  const [heldKeys, setHeldKeys] = useState([]);
  const [tuning, setTuning] = useState({ transpose: 0, halfStep: false, mouse: 0 });
  const [audio, setAudio] = useState(invoke
    ? { message: "正在连接音频设备", state: "pending" }
    : { message: "请在桌面应用中启用声音", state: "pending" });

  const session = useRef(INITIAL_ACTIVITY);
  const settings = useRef(tuning);
  const audioQueue = useRef(Promise.resolve());
  const [keys] = useState(() => createKeys(setHeldKeys));
  const cancelDemo = useRef(null);
  const feedbackTimer = useRef(null);
  const recorder = useRef(null);
  const [takeNotice, setTakeNotice] = useState("");
  const [takes, setTakes] = useState(loadTakes);
  const [storageError, setStorageError] = useState(null);
  const songs = useMemo(() => [
    ...SCORES, ...takes.filter(take => take.kind === "score").map(transcribe),
  ], [takes]);
  const song = songs[songIndex] ?? SCORES[0];

  function storeTakes(next) {
    setTakes(next);
    try {
      localStorage.setItem(LIBRARY, JSON.stringify(next));
      setStorageError(null);
    } catch {
      setStorageError("本地保存失败，当前更改仅在本次运行有效");
    }
  }

  function record(kind) {
    if (session.current.mode !== "idle") return;
    if (keys.reset()) command("release_manual");
    const started = performance.now();
    recorder.current = beginTake(kind, effectiveTuning(settings.current), started);
    resetActivity({
      mode: "record", started,
      message: kind === "keys" ? "正在录制按键与变调" : "正在录制单声部曲谱",
    });
  }

  function saveTake() {
    const take = recorder.current.finish();
    recorder.current = null;
    if (!take) {
      setTakeNotice("未按下琴键，已取消录制");
      resetActivity();
      return;
    }
    take.id = crypto.randomUUID();
    const label = take.kind === "keys" ? "按键" : "曲谱";
    take.title = label + " · " + new Date().toLocaleTimeString("zh-CN", { hour12: false });
    storeTakes([take, ...takes]);
    if (take.kind === "score") setSongIndex(SCORES.length);
    else if (songIndex >= SCORES.length) setSongIndex(songIndex + 1);
    setTakeNotice("已保存" + label + " · " + take.count + " 音");
    resetActivity();
  }

  function removeTake(take) {
    const index = songs.findIndex(item => item.id === take.id);
    if (index === songIndex) setSongIndex(0);
    else if (index >= 0 && index < songIndex) setSongIndex(songIndex - 1);
    setTakeNotice("");
    storeTakes(takes.filter(item => item.id !== take.id));
    resetActivity();
  }

  function replayTake(take) {
    resetActivity({ mode: "replay", message: "正在回放 " + take.title });
    if (keys.reset()) command("release_manual");
    cancelDemo.current = replay(take, (name, payload) => {
      if (name === "start_note") keys.down(payload.key, "replay-" + payload.key);
      if (name === "release_note") keys.up("replay-" + payload.key);
      if (["start_note", "release_note", "set_tuning"].includes(name)) command(name, payload);
    }, () => {
      setTakeNotice("回放完成");
      resetActivity();
    });
  }

  function command(name, payload) {
    recorder.current?.capture(name, payload);
    if (!invoke) return;
    // Keep presses, releases and tuning changes ordered across the asynchronous desktop bridge.
    audioQueue.current = audioQueue.current
      .then(() => invoke(name, payload))
      .catch((error) => setAudio({ message: String(error), state: "error" }));
  }

  useEffect(() => {
    if (!invoke) return;
    let active = true;
    let timer;

    async function checkAudio() {
      let next;
      try {
        await invoke("audio_status");
        next = { message: "音频就绪", state: "ready" };
      } catch (error) {
        const message = String(error);
        next = { message, state: message === "正在连接音频设备" ? "pending" : "error" };
      }
      if (active) {
        setAudio((previous) => previous.message === next.message ? previous : next);
        timer = setTimeout(checkAudio, next.state === "pending" ? 200 : 3000);
      }
    }

    checkAudio();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  function updateActivity(changes) {
    session.current = { ...session.current, ...changes };
    setActivity(session.current);
  }

  function resetActivity(changes = {}) {
    cancelDemo.current?.();
    cancelDemo.current = null;
    if (session.current.mode === "replay") {
      keys.reset();
      command("release_manual");
      command("set_tuning", effectiveTuning(settings.current));
    }
    clearTimeout(feedbackTimer.current);
    updateActivity({ ...INITIAL_ACTIVITY, ...changes });
  }

  function stop() {
    if (recorder.current) return saveTake();
    setTakeNotice("");
    resetActivity({ message: "已停止" });
  }

  function selectSong(index) {
    resetActivity();
    if (songs[index]?.id) updateTuning({ transpose: 0, halfStep: false, mouse: 0 });
    setSongIndex(index);
  }

  function startDemo() {
    resetActivity({ mode: "demo", message: "正在示范播放", tone: "active" });

    cancelDemo.current = playScore(song, {
      press,
      release,
      highlight: (position, timing) => updateActivity({ position, timing }),
      finish: () => resetActivity({
        position: song.notes.length, message: "示范播放完成", tone: "success",
      }),
    });
  }

  function startPractice() {
    resetActivity({ mode: "practice", mistakes: 0 });
    nextTarget(0);
  }

  function nextTarget(from, correct = false) {
    const position = song.notes.findIndex((event, index) => index >= from && event.key !== null);
    if (position < 0) {
      updateActivity({
        position: song.notes.length, mode: "idle", rejectedKey: null, message: "跟练完成", tone: "success",
      });
    } else {
      const key = practiceKey(song.notes[position]);
      updateActivity({
        position,
        rejectedKey: null,
        message: (correct ? "正确 · " : "") + "请按 " + key,
        tone: correct ? "success" : "active",
      });
    }
  }

  function judge(key, target) {
    clearTimeout(feedbackTimer.current);
    if (key === target) {
      nextTarget(session.current.position + 1, true);
      return;
    }
    updateActivity({
      mistakes: session.current.mistakes + 1,
      rejectedKey: key,
      message: "按错了，请按 " + practiceKey(song.notes[session.current.position]),
      tone: "error",
    });
    feedbackTimer.current = setTimeout(() => updateActivity({ rejectedKey: null }), 360);
  }

  function press(key, source, scoreNote) {
    if (session.current.mode === "replay" || !keys.down(key, source)) return;
    const target = session.current.mode === "practice" ? song.notes[session.current.position] : null;
    const event = scoreNote ?? (target?.key === key ? target : null);
    command("start_note", {
      key,
      accidental: event?.accidental ?? 0,
      octave: event?.octave ?? 0,
      tonic: event ? song.tonic : undefined,
    });
    if (target) judge(key, target.key);
  }

  function release(source) {
    const key = keys.up(source);
    if (key !== undefined) command("release_note", { key });
  }

  function updateTuning(changes) {
    if (session.current.mode === "replay") return;
    const previous = settings.current;
    const next = { ...previous, ...changes };
    if (previous.transpose === next.transpose && previous.halfStep === next.halfStep && previous.mouse === next.mouse) return;
    settings.current = next;
    setTuning(next);
    const before = effectiveTuning(previous);
    const after = effectiveTuning(next);
    if (before.transpose !== after.transpose || before.halfStep !== after.halfStep) command("set_tuning", after);
  }

  const keyDown = useEffectEvent((event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.code === "Escape" && event.target.closest?.('[role="combobox"][aria-expanded="true"]')) return;
    if (event.code === "Escape" && session.current.mode !== "idle") {
      stop();
      return;
    }
    if (event.target.closest?.("input, textarea, [contenteditable]")) return;
    const key = KEY_CODES.indexOf(event.code === "Comma" ? "Period" : event.code);
    if (key < 0) return;
    event.preventDefault();
    press(key, event.code);
  });
  const keyUp = useEffectEvent((event) => release(event.code));

  // Pointer events collapse extra button presses on one mouse into a single pointer.
  // Mouse events expose every button transition, including middle + right.
  const reconcileButtons = useEffectEvent((event) => {
    if (event.type !== "mousedown" && !(event.buttons & MOUSE.lower)) release("mouse-reed");
    const held = settings.current.mouse;
    const mouse = mouseTuning(held, event);
    if (held !== mouse) updateTuning({ mouse });
  });
  const resetInputs = useEffectEvent(() => {
    if (["record", "replay", "demo"].includes(session.current.mode)) stop();
    if (keys.reset()) command("release_manual");
    updateTuning({ mouse: 0 });
  });
  const onVisibility = useEffectEvent(() => {
    if (document.hidden) resetInputs();
  });

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal };
    window.addEventListener("keydown", keyDown, { ...options, capture: true });
    window.addEventListener("keyup", keyUp, { ...options, capture: true });
    window.addEventListener("mousedown", reconcileButtons, options);
    window.addEventListener("mouseup", reconcileButtons, options);
    window.addEventListener("mousemove", reconcileButtons, options);
    window.addEventListener("blur", resetInputs, options);
    document.addEventListener("visibilitychange", onVisibility, options);
    return () => {
      controller.abort();
      keys.reset();
      cancelDemo.current?.();
      clearTimeout(feedbackTimer.current);
    };
  }, []);

  return {
    activity,
    audio,
    heldKeys,
    takes,
    takeNotice,
    songs,
    record,
    removeTake,
    replayTake,
    storageError,
    song,
    songIndex,
    tuning,
    effectiveTuning: effectiveTuning(tuning),
    press,
    release,
    selectSong,
    startDemo,
    startPractice,
    stop,
    shift: (amount) => updateTuning({ transpose: clampTranspose(settings.current.transpose + amount) }),
    toggleHalf: () => updateTuning({ halfStep: !settings.current.halfStep }),
  };
}
