// Schedule against one clock so timer jitter does not accumulate across bars.
export function playScore(song, { press, release, highlight, finish }, clock = globalThis) {
  const beatMs = 60_000 / song.bpm;
  let index = 0;
  let start = clock.performance.now();
  let timer;
  let pressed = false;

  function lift() {
    if (pressed) release("demo");
    pressed = false;
  }

  function next() {
    const now = clock.performance.now();
    while (index < song.notes.length && start + song.notes[index].beats * beatMs <= now) {
      start += song.notes[index++].beats * beatMs;
    }
    const note = song.notes[index];
    if (!note) {
      finish();
      return;
    }

    const duration = note.beats * beatMs;
    const liftAt = start + duration * 0.86;
    start += duration;
    highlight(index++, { start: start - duration, duration });
    if (note.key !== null && liftAt > now) {
      press(note.key, "demo", note);
      pressed = true;
      timer = clock.setTimeout(() => {
        lift();
        timer = clock.setTimeout(next, Math.max(0, start - clock.performance.now()));
      }, Math.max(0, liftAt - clock.performance.now()));
    } else {
      timer = clock.setTimeout(next, Math.max(0, start - clock.performance.now()));
    }
  }

  next();
  return () => {
    clock.clearTimeout(timer);
    lift();
  };
}
