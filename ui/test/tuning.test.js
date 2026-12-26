import assert from "node:assert/strict";
import test from "node:test";
import { effectiveTuning, mouseTuning } from "../src/tuning.js";

function down(button, buttons, control = false) {
  return {
    type: "mousedown", button, buttons,
    target: { closest: (selector) => selector === ".workspace" || control },
    preventDefault() {},
  };
}

const released = (buttons) => ({ type: "mouseup", buttons });
const pitch = (mouse) => effectiveTuning({ mouse, transpose: 0, halfStep: false });

test("中键与右键按下顺序不影响组合，松开任意一键后保留另一键", () => {
  const middle = mouseTuning(0, down(1, 4));
  const right = mouseTuning(0, down(2, 2));
  const both = mouseTuning(middle, down(2, 6));
  assert.equal(both, mouseTuning(right, down(1, 6)));
  assert.deepEqual(pitch(both), { transpose: 1, halfStep: true });
  assert.deepEqual(pitch(mouseTuning(both, released(2))), { transpose: 1, halfStep: false });
  assert.deepEqual(pitch(mouseTuning(both, released(4))), { transpose: 0, halfStep: true });
  assert.deepEqual(pitch(mouseTuning(both, released(0))), { transpose: 0, halfStep: false });
});

test("长按左键临时降调，放开后保留面板音高，点击琴键不降调", () => {
  const saved = { transpose: 3, halfStep: true };
  const mouse = mouseTuning(0, down(0, 1));
  assert.deepEqual(effectiveTuning({ ...saved, mouse }), { transpose: 2, halfStep: true });
  assert.deepEqual(effectiveTuning({ ...saved, mouse: mouseTuning(mouse, released(0)) }), saved);
  assert.deepEqual(pitch(mouseTuning(0, down(0, 1, true))), pitch(0));
});
