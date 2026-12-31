import assert from "node:assert/strict";
import test from "node:test";
import { clampTranspose, demoIndicators, effectiveTuning, keyForPitch, MOUSE, mouseTuning, practiceFingering, scoreTonic } from "../src/tuning.js";
import { SCORES } from "../src/scores.js";

const neutral = { mouse: 0, transpose: 0, halfStep: false };
const raised = { ...neutral, mouse: MOUSE.raise };

test("高音 1 可用逗号或右键 + Z，中音 Z 和右键 + 逗号均不通过", () => {
  const highOne = { key: 7, octave: 0, tonic: 5 };
  assert.equal(keyForPitch(highOne, neutral), 7);
  assert.equal(keyForPitch(highOne, raised), 0);
  assert.deepEqual(practiceFingering(highOne, raised), { key: 0, mouse: MOUSE.raise });
  assert.equal(keyForPitch({ key: 0, octave: 1 }, neutral), 7);
  assert.equal(keyForPitch({ key: 7, octave: 1 }, raised), 7);
});

test("同键错八度不通过，面板与鼠标按实际发声音高叠加", () => {
  const two = { key: 1, octave: 0 };
  const highTwo = { ...two, octave: 1 };
  assert.equal(keyForPitch(two, neutral), 1);
  assert.equal(keyForPitch(two, raised), -1);
  assert.equal(keyForPitch(highTwo, neutral), -1);
  assert.equal(keyForPitch(highTwo, raised), 1);
  assert.equal(keyForPitch(two, { ...neutral, transpose: 12 }), -1);
  assert.equal(keyForPitch(two, { ...raised, transpose: -12 }), 1);
  assert.equal(keyForPitch({ ...two, octave: -1 }, { ...neutral, mouse: MOUSE.lower }), 1);
});

test("临时升降号和半音开关参与判定，等音可通过", () => {
  const flatTwo = { key: 1, accidental: -1 };
  const middle = { ...neutral, mouse: MOUSE.half };
  assert.equal(keyForPitch(flatTwo, neutral), -1);
  assert.equal(keyForPitch(flatTwo, middle), 0);
  assert.equal(keyForPitch(flatTwo, { ...neutral, transpose: -1 }), 1);
  assert.equal(keyForPitch({ key: 0 }, middle), -1);
  assert.equal(keyForPitch({ key: 0, accidental: 1 }, { ...middle, halfStep: true }), 0);
  assert.equal(keyForPitch({ key: 1, octave: 1, accidental: 1 }, { ...neutral, mouse: MOUSE.raise | MOUSE.half }), 1);
});

test("内置曲谱的提示指法能按出目标音高，含需要面板升调的倍高音", () => {
  for (const song of SCORES) {
    for (const note of song.notes) {
      if (note.key === null || note.tied) continue;
      const { transpose = 0 } = practiceFingering(note, neutral);
      const { key, mouse } = practiceFingering(note, { ...neutral, transpose });
      assert.notEqual(key, null, song.title);
      assert.equal(keyForPitch(note, { ...neutral, transpose, mouse }), key, song.title);
    }
  }
});

test("曲谱页手动按键默认使用选曲调号，跟练时跟随转调，录制曲谱取首音调号", () => {
  const song = { tonic: -5, notes: [{ tonic: -5 }, { tonic: 2 }, { tonic: 0 }] };
  assert.equal(scoreTonic(song, -1), -5);
  assert.equal(scoreTonic(song, 1), 2);
  assert.equal(scoreTonic(song, 2), 0);
  assert.equal(scoreTonic(song, 3), -5);
  assert.equal(scoreTonic({ notes: [{ tonic: 7 }] }, -1), 7);
});

test("示范按谱面的高低音与升降号高亮，含逗号键高音 1、延音和休止", () => {
  const one = { key: 0, octave: 0, accidental: 0, tonic: -12 };
  assert.equal(demoIndicators(one), 0);
  assert.equal(demoIndicators({ ...one, key: 7 }), 0);
  assert.equal(demoIndicators({ ...one, key: 7, tied: true }), 0);
  assert.equal(demoIndicators({ ...one, key: 7, accidental: 1 }), MOUSE.half);
  assert.equal(demoIndicators({ ...one, key: 1, octave: 1 }), MOUSE.raise);
  assert.equal(demoIndicators({ ...one, key: 7, octave: 1, tied: true }), MOUSE.raise);
  assert.equal(demoIndicators({ ...one, octave: -1 }), MOUSE.lower);
  assert.equal(demoIndicators({ ...one, accidental: 1 }), MOUSE.half);
  assert.equal(demoIndicators({ ...one, octave: -1, accidental: 1 }), MOUSE.lower | MOUSE.half);
  assert.equal(demoIndicators({ ...one, octave: 2, accidental: -1 }), MOUSE.raise | MOUSE.half);
  assert.equal(demoIndicators({ key: null, octave: 1, accidental: 1 }), 0);
  assert.equal(demoIndicators(undefined), 0);
});

function down(button, buttons, control = false) {
  return {
    type: "mousedown", button, buttons,
    target: { closest: (selector) => selector === ".workspace" || control },
    preventDefault() {},
  };
}

const released = (buttons) => ({ type: "mouseup", buttons });
const pitch = (mouse) => effectiveTuning({ mouse, transpose: 0, halfStep: false });

test("中键单独升半音，与左键按任意顺序组合降 11 个半音", () => {
  const middle = mouseTuning(0, down(1, 4));
  const left = mouseTuning(0, down(0, 1));
  const both = mouseTuning(middle, down(0, 5));
  assert.deepEqual(pitch(middle), { transpose: 0, halfStep: true });
  assert.equal(both, mouseTuning(left, down(1, 5)));
  assert.deepEqual(pitch(both), { transpose: -12, halfStep: true });
  assert.equal(mouseTuning(both, released(1)), left);
  assert.equal(mouseTuning(both, released(4)), middle);
  assert.equal(mouseTuning(both, released(0)), 0);
});

test("中键与右键按下顺序不影响组合，松开任意一键后保留另一键", () => {
  const middle = mouseTuning(0, down(1, 4));
  const right = mouseTuning(0, down(2, 2));
  const both = mouseTuning(middle, down(2, 6));
  assert.equal(both, mouseTuning(right, down(1, 6)));
  // 右键升八度、中键升半音，与游戏内口琴的“升调 + 半音”一致。
  assert.deepEqual(pitch(both), { transpose: 12, halfStep: true });
  assert.deepEqual(pitch(mouseTuning(both, released(2))), { transpose: 12, halfStep: false });
  assert.deepEqual(pitch(mouseTuning(both, released(4))), { transpose: 0, halfStep: true });
  assert.deepEqual(pitch(mouseTuning(both, released(0))), { transpose: 0, halfStep: false });
});

test("左键降八度，松开后保留面板音高，点击琴键不降调", () => {
  const saved = { transpose: 12, halfStep: true };
  const mouse = mouseTuning(0, down(0, 1));
  assert.deepEqual(pitch(mouse), { transpose: -12, halfStep: false });
  // 高八度面板上按住左键回到中音区，仍是同一个“1”。
  assert.deepEqual(effectiveTuning({ ...saved, mouse }), { transpose: 0, halfStep: true });
  assert.deepEqual(effectiveTuning({ ...saved, mouse: mouseTuning(mouse, released(0)) }), saved);
  assert.deepEqual(pitch(mouseTuning(0, down(0, 1, true))), pitch(0));
});

test("面板移调与鼠标八度叠加，不会被面板范围截断", () => {
  const raise = mouseTuning(0, down(2, 2));
  const lower = mouseTuning(0, down(0, 1));
  assert.deepEqual(effectiveTuning({ transpose: 12, halfStep: false, mouse: raise }), { transpose: 24, halfStep: false });
  assert.deepEqual(effectiveTuning({ transpose: -12, halfStep: false, mouse: lower }), { transpose: -24, halfStep: false });
  // 面板自身仍限制在一个八度内。
  assert.equal(clampTranspose(20), 12);
  assert.equal(clampTranspose(-20), -12);
});
