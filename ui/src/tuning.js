export const MOUSE = { lower: 1, raise: 2, half: 4 };
const BUTTON_MASKS = [MOUSE.lower, MOUSE.half, MOUSE.raise];
const INTERACTIVE = "button, a, select, input, textarea, [contenteditable], [tabindex]";
export const clampTranspose = (value) => Math.max(-12, Math.min(12, value));

export function effectiveTuning({ transpose, halfStep, mouse }) {
  const offset = Number(Boolean(mouse & MOUSE.raise)) - Number(Boolean(mouse & MOUSE.lower));
  return {
    transpose: clampTranspose(transpose + offset),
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
