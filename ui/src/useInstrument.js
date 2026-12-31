import { beginTake, replay, transcribe } from "./recording.js";
import { playScore, scoreEvents } from "./demo.js";
import { createKeys } from "./keys.js";
import { MOUSE, clampTranspose, effectiveTuning, keyForPitch, mouseTuning, practiceFingering, scoreTonic } from "./tuning.js";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { KEY_CODES, KEY_LABELS, SCORES } from "./scores.js";
import { scoreChannel, songId } from "./scoreChannel.js";
import { isOriginalKey, transposeScore } from "./transpose.js";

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
  timing: null,
  rejectedKey: null,
  mistakes: null,
  message: "点击音符设置起点",
  tone: "idle",
};

function practiceHint({ key, mouse, transpose, outOfRange }, tuning) {
  if (outOfRange) return "超出音域，请在乐谱窗口切回原调";
  if (key === null) return (tuning.halfStep ? "关闭半音，" : "") + "面板移调至 " + (transpose > 0 ? "+" : "") + transpose;
  if (key === 7 && !mouse) return "请按逗号键或右键 + Z";
  const buttons = [];
  if (mouse & MOUSE.lower) buttons.push("左键");
  if (mouse & MOUSE.raise) buttons.push("右键");
  if (mouse & MOUSE.half) buttons.push("中键");
  buttons.push(key === 7 ? "逗号键" : KEY_LABELS[key]);
  return (tuning.mouse & ~mouse ? "松开鼠标，再按 " : "请按 ") + buttons.join(" + ");
}

export function useInstrument(free) {
  const [tonic, setTonic] = useState(0);
  const [songIndex, setSongIndex] = useState(0);
  const [targetTonic, setTargetTonic] = useState(null);
  const [startPosition, setStartPosition] = useState(null);
  const [channelName] = useState(() => "harmonica-" + crypto.randomUUID());
  const channel = useRef(null);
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
    ...SCORES, ...takes.map(transcribe),
  ], [takes]);
  const sourceSong = songs[songIndex] ?? SCORES[0];
  const song = useMemo(() => transposeScore(sourceSong, targetTonic), [sourceSong, targetTonic]);

  const receiveSelection = useEffectEvent(id => {
    const index = songs.findIndex(item => songId(item) === id);
    if (index >= 0) changeSong(index, true);
  });
  const receiveTonic = useEffectEvent(value => {
    if (value === targetTonic) return;
    const keepOriginal = song === sourceSong && isOriginalKey(sourceSong, value);
    if (session.current.mode === "demo" && !keepOriginal) stop();
    setTargetTonic(value);
  });
  const publishLibrary = useEffectEvent(() => channel.current.publish(songIndex, takes, targetTonic));
  useEffect(() => {
    channel.current = scoreChannel(channelName, {
      select: receiveSelection, transpose: receiveTonic, request: publishLibrary,
    });
    return () => channel.current.close();
  }, [channelName]);
  useEffect(() => { publishLibrary(); }, [takes]);

  function storeTakes(next) {
    setTakes(next);
    try {
      localStorage.setItem(LIBRARY, JSON.stringify(next));
      setStorageError(null);
    } catch {
      setStorageError("本地保存失败，当前更改仅在本次运行有效");
    }
  }

  function record() {
    if (session.current.mode !== "idle") return;
    if (keys.reset()) command("release_manual");
    const started = performance.now();
    recorder.current = beginTake(effectiveTuning(settings.current), started);
    resetActivity({
      mode: "record", started,
      message: "正在录制",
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
    take.title = "录制 · " + new Date().toLocaleTimeString("zh-CN", { hour12: false });
    storeTakes([take, ...takes]);
    setStartPosition(null);
    setSongIndex(SCORES.length);
    setTakeNotice("已保存录制 · " + take.count + " 音");
    resetActivity();
  }

  function removeTake(take) {
    const index = songs.findIndex(item => item.id === take.id);
    if (index === songIndex) {
      setSongIndex(0);
      setStartPosition(null);
    } else if (index >= 0 && index < songIndex) setSongIndex(songIndex - 1);
    setTakeNotice("");
    storeTakes(takes.filter(item => item.id !== take.id));
    resetActivity();
  }

  function replayTake(take) {
    updateTuning({ mouse: 0 });
    resetActivity({ mode: "replay", message: "正在回放 " + take.title });
    startPlayback(take.events, () => replay(take, (name, payload) => {
      if (name === "start_note") keys.down(payload.key, "replay-" + payload.key);
      if (name === "release_note") keys.up("replay-" + payload.key);
    }, () => {
      setTakeNotice("回放完成");
      resetActivity();
    }));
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
    if (session.current.mode === "replay" || session.current.mode === "demo") {
      keys.reset();
      command("stop_sequence");
      if (session.current.mode === "replay") command("set_tuning", effectiveTuning(settings.current));
    }
    clearTimeout(feedbackTimer.current);
    updateActivity({ ...INITIAL_ACTIVITY, ...changes });
  }

  function stop() {
    if (recorder.current) return saveTake();
    setTakeNotice("");
    resetActivity({ message: "已停止" });
  }

  function changeSong(index, remote = false) {
    // A preview can change songs while the player is recording or replaying.
    if (session.current.mode !== "record" && session.current.mode !== "replay") {
      resetActivity();
      if (songs[index].id && !(remote && free)) updateTuning({ transpose: 0, halfStep: false, mouse: 0 });
    }
    setStartPosition(null);
    setSongIndex(index);
  }

  function selectSong(index) {
    changeSong(index);
    channel.current.select(songs[index]);
  }

  function startPlayback(events, follow) {
    keys.reset();
    // Start the visual clock at dispatch. A hidden WebView might not receive
    // the bridge response until the song is well under way.
    let cancelVisuals;
    const cancel = () => cancelVisuals?.();
    cancelDemo.current = cancel;
    audioQueue.current = audioQueue.current.then(() => {
      if (cancelDemo.current !== cancel) return;
      const ready = invoke?.("play_sequence", { events });
      cancelVisuals = follow();
      return ready;
    }).catch(error => {
      if (cancelDemo.current !== cancel) return;
      resetActivity({ message: "播放失败", tone: "error" });
      setAudio({ message: String(error), state: "error" });
    });
  }

  function startDemo() {
    const from = startPosition ?? 0;
    resetActivity({ mode: "demo", position: from, message: "正在示范播放", tone: "active" });

    // Audio stays in the original register. The keyboard follows the new fingering.
    startPlayback(scoreEvents(sourceSong, from), () => playScore(song, {
      from,
      press: keys.down,
      release: keys.up,
      highlight: (position, timing) => updateActivity({ position, timing }),
      finish: () => resetActivity({
        position: song.notes.length, message: "示范播放完成", tone: "success",
      }),
    }));
  }

  function chooseStartPosition(position) {
    resetActivity();
    setStartPosition(previous => previous === position ? null : position);
  }

  function startPractice() {
    resetActivity({ mode: "practice", mistakes: 0 });
    nextTarget(startPosition ?? 0);
  }

  function nextTarget(from, correct = false) {
    const position = song.notes.findIndex((event, index) => index >= from && event.key !== null && !event.tied);
    if (position < 0) {
      updateActivity({
        position: song.notes.length, mode: "idle", rejectedKey: null, message: "跟练完成", tone: "success",
      });
    } else {
      updateActivity({
        position,
        rejectedKey: null,
        message: correct ? "正确 · " : "",
        tone: correct ? "success" : "active",
      });
    }
  }

  function judge(key, target) {
    clearTimeout(feedbackTimer.current);
    if (key === keyForPitch(target, settings.current)) {
      nextTarget(session.current.position + 1, true);
      return;
    }
    updateActivity({
      mistakes: session.current.mistakes + 1,
      rejectedKey: key,
      message: "音高不符，",
      tone: "error",
    });
    feedbackTimer.current = setTimeout(() => updateActivity({ rejectedKey: null }), 360);
  }

  function press(key, source) {
    if (session.current.mode === "replay" || !keys.down(key, source)) return;
    const target = session.current.mode === "practice" ? song.notes[session.current.position] : null;
    command("start_note", {
      key,
      accidental: 0,
      octave: 0,
      tonic: free ? tonic : scoreTonic(song, session.current.position),
    });
    if (target) judge(key, target);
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
    if (event.target.closest?.("dialog")) return;
    if (event.code === "Escape" && event.target.closest?.('[role="combobox"][aria-expanded="true"]')) return;
    if (event.code === "Escape" && session.current.mode !== "idle") {
      stop();
      return;
    }
    if (event.target.closest?.("input, textarea, [contenteditable]")) return;
    // Only the eight game keys sound: the harmonica in game has no period or slash key.
    const key = KEY_CODES.indexOf(event.code);
    if (key < 0) return;
    event.preventDefault();
    if (!event.repeat) press(key, event.code);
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
    const { mode } = session.current;
    if (mode === "replay") return;
    if (mode === "record") stop();
    if (keys.reset(mode === "demo" ? "demo" : undefined)) command("release_manual");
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
      if (cancelDemo.current) {
        cancelDemo.current();
        cancelDemo.current = null;
        command("stop_sequence");
      }
      clearTimeout(feedbackTimer.current);
    };
  }, []);

  const fingering = activity.mode === "practice" ? practiceFingering(song.notes[activity.position], tuning) : null;
  return {
    activity: fingering ? { ...activity, message: activity.message + practiceHint(fingering, tuning) } : activity,
    targetKey: fingering?.key,
    tonic,
    setTonic,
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
    targetTonic,
    channelName,
    startPosition,
    chooseStartPosition,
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
