import { test } from "node:test";
import assert from "node:assert/strict";
import { createKeys } from "../src/keys.js";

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

test("两个键同时短按，各自亮起，发声立即释放", (t) => {
  const { keys, advance, read } = setup(t);
  assert.equal(keys.down(0, "KeyZ"), true);
  assert.equal(keys.down(1, "KeyX"), true);
  assert.equal(keys.up("KeyZ"), 0);
  assert.equal(keys.up("KeyX"), 1);
  assert.deepEqual(read(), [0, 1]);
  advance(90);
  assert.deepEqual(read(), []);
});

test("快速重按不会被旧的熄灯计时器覆盖，长按键独立松开", (t) => {
  const { keys, advance, read } = setup(t);
  keys.down(0, "KeyZ");
  keys.down(1, "KeyX");
  keys.up("KeyZ");
  advance(40);
  assert.equal(keys.down(0, "KeyZ"), true);
  advance(100);
  assert.deepEqual(read(), [0, 1]);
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
