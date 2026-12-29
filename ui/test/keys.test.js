import { test } from "node:test";
import assert from "node:assert/strict";
import { createKeys } from "../src/keys.js";
import { KEY_CODES, KEY_LABELS } from "../src/scores.js";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let time = 0;
  let lit = [];
  const keys = createKeys((current) => { lit = current; }, {
    performance: { now: () => time },
    setTimeout, clearTimeout,
  });
  function advance(ms) {
    time += ms;
    t.mock.timers.tick(ms);
  }
  return { keys, advance, read: () => lit };
}

test("窗口失焦时保留示范按键，清除键盘与鼠标来源", (t) => {
  const { keys, read } = setup(t);
  keys.down(1, "KeyX");
  keys.down(2, "demo");
  keys.down(2, "mouse-reed");
  assert.equal(keys.reset("demo"), false);
  assert.deepEqual(read(), [2]);
  assert.equal(keys.up("demo"), 2);
  assert.equal(keys.down(1, "KeyX"), true);
  assert.equal(keys.reset("demo"), true);
  assert.deepEqual(read(), []);
});

test("后按的键立即接管高亮和发声，旧键重复或松开均不干扰", (t) => {
  const { keys, advance, read } = setup(t);
  assert.equal(keys.down(0, "KeyZ"), true);
  assert.equal(keys.down(1, "KeyX"), true);
  assert.deepEqual(read(), [1]);
  assert.equal(keys.down(0, "KeyZ"), false);
  assert.equal(keys.up("KeyZ"), undefined);
  assert.equal(keys.up("KeyX"), 1);
  assert.deepEqual(read(), [1]);
  advance(90);
  assert.deepEqual(read(), []);
});

test("松开新键后旧键不恢复，必须松开再按", (t) => {
  const { keys, advance, read } = setup(t);
  keys.down(0, "KeyZ");
  keys.down(1, "KeyX");
  assert.equal(keys.up("KeyX"), 1);
  advance(100);
  assert.deepEqual(read(), []);
  assert.equal(keys.down(0, "KeyZ"), false);
  assert.equal(keys.up("KeyZ"), undefined);
  assert.equal(keys.down(0, "KeyZ"), true);
  assert.deepEqual(read(), [0]);
});

test("快速重按不会被旧的熄灯计时器覆盖", (t) => {
  const { keys, advance, read } = setup(t);
  keys.down(0, "KeyZ");
  keys.up("KeyZ");
  advance(40);
  keys.down(1, "KeyX");
  assert.equal(keys.down(0, "KeyZ"), true);
  advance(100);
  assert.deepEqual(read(), [0]);
  keys.up("KeyX");
  assert.deepEqual(read(), [0]);
  assert.equal(keys.reset(), true);
  assert.deepEqual(read(), []);
});

test("同键重复事件或鼠标与键盘同时按住时只在最后一个来源松开时停音", (t) => {
  const { keys, advance, read } = setup(t);
  assert.equal(keys.down(2, "KeyC"), true);
  assert.equal(keys.down(2, "KeyC"), false);
  assert.equal(keys.down(2, "mouse-reed"), false);
  advance(100);
  assert.equal(keys.up("KeyC"), undefined);
  assert.deepEqual(read(), [2]);
  assert.equal(keys.up("mouse-reed"), 2);
  assert.deepEqual(read(), []);
});

test("八个琴键与游戏内口琴一致：Z X C V B N M 加逗号", () => {
  assert.deepEqual(KEY_LABELS, ["Z", "X", "C", "V", "B", "N", "M", ","]);
  assert.deepEqual(KEY_CODES, ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma"]);
});

test("游戏内没有句号和斜杠键，这两个键不发声", () => {
  assert.ok(!KEY_CODES.includes("Period"), "句号键不应映射到任何琴键");
  assert.ok(!KEY_CODES.includes("Slash"), "斜杠键不应映射到任何琴键");
  assert.ok(!KEY_LABELS.includes(".") && !KEY_LABELS.includes("/"));
});
