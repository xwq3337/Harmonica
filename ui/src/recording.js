const STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
const QUARTER_BEAT_MS = 125; // 120 bpm, quantized to sixteenth notes

export function beginTake(kind, tuning, now = performance.now()) {
  const events = [{ at: 0, name: "set_tuning", payload: tuning }];
  const held = new Set();
  let count = 0;

  function capture(name, payload, time = performance.now()) {
    if (name === "start_note") {
      held.add(payload.key);
      count++;
    } else if (name === "release_note") {
      if (!held.delete(payload.key)) return;
    } else if (name === "release_manual") {
      for (const key of held) capture("release_note", { key }, time);
      return;
    } else if (name !== "set_tuning") return;
    events.push({ at: Math.round(time - now), name, payload });
  }

  function finish(time = performance.now()) {
    capture("release_manual", null, time);
    if (!count) return null;
    const first = events.find((event) => event.name === "start_note").at;
    const timeline = events.map(event => ({ ...event, at: Math.max(0, event.at - first) }));
    const duration = timeline.at(-1).at;
    return { kind, events: timeline, count, duration };
  }

  return { capture, finish, get count() { return count; } };
}

// A score is a single melodic line. A new attack ends the preceding note.
export function transcribe(take) {
  const notes = [];
  let shift = 0;
  let current;
  let sourceKey;
  let cursor = 0;
  const grid = (ms) => Math.round(ms / QUARTER_BEAT_MS);

  function lift(at) {
    const end = Math.max(cursor + 1, grid(at));
    current.beats = (end - cursor) / 4;
    cursor = end;
    current = null;
    sourceKey = undefined;
  }

  for (const { name, payload, at } of take.events) {
    if (name === "set_tuning") {
      shift = payload.transpose + Number(payload.halfStep);
    } else if (name === "start_note") {
      if (current) lift(at);
      const gap = grid(at) - cursor;
      if (gap > 0) {
        notes.push({ key: null, beats: gap / 4 });
        cursor += gap;
      }
      const pitch = STEPS[payload.key] + shift;
      const octave = Math.min(1, Math.floor(pitch / 12));
      const degree = pitch - octave * 12;
      const key = STEPS.findLastIndex((step) => step <= degree);
      sourceKey = payload.key;
      current = { key, octave, accidental: degree - STEPS[key] };
      notes.push(current);
    } else if (name === "release_note" && current && sourceKey === payload.key) {
      lift(at);
    }
  }
  if (current) lift(take.duration);
  return {
    id: take.id, title: take.title, bpm: 120,
    notes: notes.map((note, index) => ({
      ...note, accidental: note.accidental ?? 0, octave: note.octave ?? 0,
      lyric: "", lyricIndex: null, startsBar: index === 0,
    })),
  };
}

export function replay(take, send, finish, clock = globalThis) {
  const origin = clock.performance.now();
  let index = 0;
  let timer;
  function step() {
    const elapsed = clock.performance.now() - origin;
    while (index < take.events.length && take.events[index].at <= elapsed) {
      const { name, payload } = take.events[index++];
      send(name, payload);
    }
    if (index === take.events.length) finish();
    else timer = clock.setTimeout(step, Math.ceil(take.events[index].at - elapsed));
  }
  step();
  return () => clock.clearTimeout(timer);
}
