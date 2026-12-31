// Keep playback indices and timing intact when one cell covers several events.
export function scoreDisplay(notes) {
  const cells = [];
  const positions = [];
  let phrase;
  let pendingBar = false;
  for (const note of notes) {
    const previous = cells.at(-1);
    // A 2/4 to 4/4 change leaves the quarter-note duration and held key intact.
    if (note.tied && previous && (note.lyricless || previous.lyricIndex === note.lyricIndex) &&
        previous.bpm === note.bpm) {
      positions.push({ index: cells.length - 1, offset: previous.beats });
      previous.beats += note.beats;
      pendingBar ||= note.startsBar;
      continue;
    }
    const cell = { ...note, position: positions.length, startsBar: pendingBar || note.startsBar, span: 0, bars: 0 };
    pendingBar = false;
    if (cell.extend && phrase && cell.lyricIndex === phrase.lyricIndex) {
      phrase.span++;
      if (cell.startsBar) phrase.bars++;
    } else {
      phrase = cell;
    }
    positions.push({ index: cells.length, offset: 0 });
    cells.push(cell);
  }
  return { cells, positions };
}

export function scoreCursor({ cells, positions }, { mode, position }, startPosition) {
  const startCell = positions[startPosition]?.index;
  const cellIndex = positions[position]?.index ?? (position < 0 ? -1 : cells.length);
  // The demo has no timed note until its first highlight arrives.
  const scrollIndex = mode === "idle" && position < 0 ? startCell ?? cellIndex : cellIndex;
  return { startCell, cellIndex, scrollIndex };
}

export function beatLabel(beats) {
  for (const denominator of [1, 2, 3, 4, 6, 8, 10, 12, 16, 24]) {
    const numerator = Math.round(beats * denominator);
    if (Math.abs(numerator - beats * denominator) < 1e-7) {
      return denominator === 1 ? String(numerator) : numerator + "/" + denominator;
    }
  }
  return String(Number(beats.toFixed(3)));
}
