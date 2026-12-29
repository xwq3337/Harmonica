export const MOUSE = { lower: 1, raise: 2, half: 4 };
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

export function mouseTuning(current, event) {
  if (event.type !== "mousedown") return current & event.buttons;
  const bit = BUTTON_MASKS[event.button];
  if (!bit || !event.target.closest?.(".workspace")) return current;
  if (bit === MOUSE.lower && event.target.closest(INTERACTIVE)) return current;
  event.preventDefault();
  return (current & event.buttons) | bit;
}
