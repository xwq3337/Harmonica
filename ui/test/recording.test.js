import test from "node:test";
import assert from "node:assert/strict";
import { beginTake, replay, transcribe } from "../src/recording.js";

const base = { transpose: 0, halfStep: false };

test("录制转谱把高音 1 映射到逗号键，倍高音 1 才额外升八度", () => {
  const take = beginTake(base, 0);
  take.capture("start_note", { key: 7 }, 0);
  take.capture("set_tuning", { transpose: 12, halfStep: false }, 500);
  take.capture("start_note", { key: 0 }, 500);
  take.capture("start_note", { key: 7 }, 1000);
  const { notes } = transcribe(take.finish(1500));
  assert.deepEqual(notes.map(n => [n.key, n.octave]), [[7, 0], [7, 0], [7, 1]]);
});

test("自由演奏换调后原始录制和转谱均保留每次按键的主音", () => {
  const take = beginTake(base, 0);
  take.capture("start_note", { key: 0, tonic: 6 }, 0);
  take.capture("start_note", { key: 0, tonic: 2 }, 500);
  const saved = JSON.parse(JSON.stringify(take.finish(1000)));
  assert.deepEqual(saved.events.filter(e => e.name === "start_note").map(e => e.payload.tonic), [6, 2]);
  assert.deepEqual(transcribe(saved).notes.map(n => [n.key, n.tonic, n.beats]), [[0, 6, 1], [0, 2, 1]]);
});

test("录制换键时结束旧音，忽略旧键松开，停止时补齐当前松键", () => {
  assert.equal(beginTake(base, 0).finish(10), null);
  const take = beginTake(base, 0);
  take.capture("start_note", { key: 0 }, 100);
  take.capture("start_note", { key: 1 }, 200);
  take.capture("set_tuning", { transpose: 2, halfStep: true }, 225);
  take.capture("release_note", { key: 0 }, 300);
  const saved = take.finish(400);
  assert.equal(saved.count, 2);
  assert.deepEqual(saved.events.map(e => [e.at, e.name, e.payload.key]), [
    [0, "set_tuning", undefined], [0, "start_note", 0],
    [100, "release_note", 0], [100, "start_note", 1],
    [125, "set_tuning", undefined], [300, "release_note", 1],
  ]);
});

test("录制曲谱保留休止和音长，按实际变调生成简谱", () => {
  const take = beginTake({ transpose: -12, halfStep: false }, 0);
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
  const take = beginTake(base, 0);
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
