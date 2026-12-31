export const MOUSE = { lower: 1, raise: 2, half: 4 };
export const STEPS = [0, 2, 4, 5, 7, 9, 11, 12];
const BUTTON_MASKS = [MOUSE.lower, MOUSE.half, MOUSE.raise];
const INTERACTIVE = "button, a, select, input, textarea, [contenteditable], [tabindex]";
export const clampTranspose = (value) => Math.max(-12, Math.min(12, value));

// The comma key already sounds high 1. Only show extra octave shifts.
export function demoIndicators(note) {
  if (note?.key == null) return 0;
  const { octave } = note;
  const register = octave > 0 ? MOUSE.raise : octave < 0 ? MOUSE.lower : 0;
  return register | (note.accidental ? MOUSE.half : 0);
}

// A recorded score stores the tonic on its notes rather than on the song.
export function scoreTonic(song, position) {
  return song.notes[position]?.tonic ?? song.tonic ?? song.notes[0]?.tonic ?? 0;
}

// Matches the in-game harmonica: left mouse drops a whole octave, right mouse
// raises a whole octave and middle mouse raises one semitone (♯). The panel
// transposition stays a semitone step and the modifiers stack on top of it
// without being clamped away.
export function effectiveTuning({ transpose, halfStep, mouse }) {
  const octaves = Number(Boolean(mouse & MOUSE.raise)) - Number(Boolean(mouse & MOUSE.lower));
  return {
    transpose: clampTranspose(transpose) + 12 * octaves,
    halfStep: halfStep || Boolean(mouse & MOUSE.half),
  };
}

export function relativePitch(note) {
  return STEPS[note.key] + 12 * (note.octave ?? 0) + (note.accidental ?? 0);
}

// Spell chromatic notes with sharps to match the middle mouse button.
// High 1 (and its sharp) uses the comma key, which already adds 12.
export function spellPitch(pitch) {
  const useComma = pitch >= 12 && pitch % 12 < 2;
  const octave = Math.floor(pitch / 12) - Number(useComma);
  const degree = pitch - octave * 12;
  const key = STEPS.findLastIndex(step => step <= degree);
  return { key, octave, accidental: degree - STEPS[key] };
}

// The written and played notes share the current tonic. Keep the octave in
// the comparison: only a key that sounds at the exact pitch can advance.
export function keyForPitch(note, tuning) {
  if (note?.key == null) return -1;
  const { transpose, halfStep } = effectiveTuning(tuning);
  return STEPS.indexOf(relativePitch(note) - transpose - Number(halfStep));
}

export function practiceFingering(note, tuning) {
  // Prefer a fingering that works with the buttons already held. A flat
  // can be played by raising the adjacent lower note a semitone.
  const { lower, raise, half } = MOUSE;
  for (const mouse of [tuning.mouse, 0, raise, lower, half, raise | half, lower | half]) {
    const key = keyForPitch(note, { ...tuning, mouse });
    if (key !== -1) return { key, mouse };
  }
  // Very high notes and extreme panel settings can exceed the mouse range.
  const pitch = relativePitch(note);
  if (pitch < -24 || pitch > 37) return { key: null, outOfRange: true };
  return { key: null, transpose: pitch < -12 ? -12 : pitch > 25 ? 12 : 0 };
}

export function mouseTuning(current, event) {
  if (event.type !== "mousedown") return current & event.buttons;
  const bit = BUTTON_MASKS[event.button];
  if (!bit || !event.target.closest?.(".workspace")) return current;
  if (bit === MOUSE.lower && event.target.closest(INTERACTIVE)) return current;
  event.preventDefault();
  return (current & event.buttons) | bit;
}
