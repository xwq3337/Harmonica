import test from "node:test";
import assert from "node:assert/strict";
import { beginTake, replay, transcribe } from "../src/recording.js";

const base = { transpose: 0, halfStep: false };

test("按键录制保留多键重叠与调音，停止时补齐松键，空录制不入库", () => {
  assert.equal(beginTake("keys", base, 0).finish(10), null);
  const take = beginTake("keys", base, 0);
  take.capture("start_note", { key: 0 }, 100);
  take.capture("start_note", { key: 1 }, 200);
  take.capture("set_tuning", { transpose: 2, halfStep: true }, 225);
  take.capture("release_note", { key: 0 }, 300);
  const saved = take.finish(400);
  assert.equal(saved.count, 2);
  assert.deepEqual(saved.events.map(e => [e.at, e.name, e.payload.key]), [
    [0, "set_tuning", undefined], [0, "start_note", 0], [100, "start_note", 1],
    [125, "set_tuning", undefined], [200, "release_note", 0], [300, "release_note", 1],
  ]);
});

test("录制曲谱保留休止和音长，按实际变调生成简谱", () => {
  const take = beginTake("score", { transpose: -12, halfStep: false }, 0);
  take.capture("start_note", { key: 0 }, 500);
  take.capture("release_note", { key: 0 }, 1000);
  take.capture("set_tuning", { transpose: 0, halfStep: true }, 1100);
  take.capture("start_note", { key: 1 }, 1250);
  const score = transcribe(JSON.parse(JSON.stringify(take.finish(1500))));
  assert.deepEqual(score.notes.map(n => [n.key, n.beats, n.octave, n.accidental]), [
    [0, 1, -1, 0], [null, 0.5, 0, 0], [1, 0.5, 0, 1],
  ]);
});

test("回放按原始顺序发送事件，中途取消后无剩余触发", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const clock = { performance: { now: Date.now }, setTimeout, clearTimeout };
  const take = beginTake("keys", base, 0);
  take.capture("start_note", { key: 0 }, 0);
  take.capture("release_note", { key: 0 }, 250);
  const saved = take.finish(250);
  const log = [];
  const run = () => replay(saved, name => log.push(name), () => log.push("end"), clock);
  const cancel = run();
  cancel();
  t.mock.timers.tick(500);
  assert.deepEqual(log, ["set_tuning", "start_note"]);
  log.length = 0;
  run();
  t.mock.timers.tick(250);
  assert.deepEqual(log, ["set_tuning", "start_note", "release_note", "end"]);
});
