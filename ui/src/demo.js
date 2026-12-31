const durationMs = (note, song) => note.beats * 60_000 / (note.bpm ?? song.bpm);

// Send the remaining performance once, timed from the selected note.
export function scoreEvents(song, from = 0) {
  const events = [];
  let at = 0;
  let active = null;
  function lift() {
    if (active !== null) events.push({ at, name: "release_note", payload: { key: active } });
    active = null;
  }
  for (let index = from; index < song.notes.length; index++) {
    const note = song.notes[index];
    if (note.key === null) lift();
    else if (!note.tied || active === null) {
      const { key, accidental = 0, octave = 0, tonic = song.tonic ?? 0 } = note;
      // A new attack replaces the previous voice, just like a second keypress.
      events.push({ at, name: "start_note", payload: { key, accidental, octave, tonic } });
      active = key;
    }
    at += durationMs(note, song);
  }
  lift();
  return events;
}

// Follow the same boundaries for the keyboard and score. Late frames skip
// straight to the current note without sending any sound commands.
export function playScore(song, { from = 0, press, release, highlight, finish }, clock = globalThis) {
  const origin = clock.performance.now();
  let index = from;
  let elapsed = 0;
  let timer;
  let pressed = false;

  function lift(replacing = false) {
    if (pressed) release("demo", replacing);
    pressed = false;
  }

  function next() {
    const now = clock.performance.now();
    let skipped = false;
    while (index < song.notes.length) {
      const note = song.notes[index];
      const start = origin + elapsed;
      elapsed += durationMs(note, song);
      const end = origin + elapsed;
      const position = index++;
      if (end <= now) {
        skipped = true;
        continue;
      }

      if (!note.tied || skipped || !pressed) {
        lift(note.key !== null);
        if (note.key !== null) {
          press(note.key, "demo", note);
          pressed = true;
        }
      }
      highlight(position, { start, duration: end - start });
      timer = clock.setTimeout(next, Math.max(0, Math.ceil(end - clock.performance.now())));
      return;
    }
    lift();
    finish();
  }

  next();
  return () => {
    clock.clearTimeout(timer);
    lift();
  };
}
