import test from "node:test";
import assert from "node:assert/strict";
import { playScore } from "../src/demo.js";
import { score, SCORES } from "../src/scores.js";
import { createKeys } from "../src/keys.js";

function setup(t) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  const clock = { performance: { now: Date.now }, setTimeout, clearTimeout };
  const events = [];
  const keys = createKeys(() => {}, clock);
  const handlers = {
    press(key, source, note) {
      assert.equal(keys.down(key, source), true);
      events.push(["down", key, note.accidental, note.octave]);
    },
    release(source) { events.push(["up", keys.up(source)]); },
    highlight(position) { events.push(["step", position]); },
    finish() { events.push(["end"]); },
  };
  return { events, run: (song) => playScore(song, handlers, clock), tick: (ms) => t.mock.timers.tick(ms) };
}

test("逐音按键和抬键，重复同音重按，休止空拍，停止后取消后续按键", (t) => {
  const { events, run, tick } = setup(t);
  const note = { key: 2, beats: 1, accidental: 1, octave: -1 };
  const cancel = run({ bpm: 60, notes: [note, { key: null, beats: 1 }, note, note] });
  tick(860);
  tick(140);
  tick(1000);
  tick(860);
  tick(140);
  cancel();
  tick(5000);
  assert.deepEqual(events, [
    ["step", 0], ["down", 2, 1, -1], ["up", 2],
    ["step", 1],
    ["step", 2], ["down", 2, 1, -1], ["up", 2],
    ["step", 3], ["down", 2, 1, -1], ["up", 2],
  ]);
});

test("一个字可以跨小节连续唱三个音，休止不消耗歌词，同字再唱独立高亮", () => {
  const first = { key: 0, beats: 1 };
  const more = { key: 1, beats: 0.5, extend: true };
  const rest = { key: null, beats: 1 };
  const song = score("测试", 90, "悠悠", [[first, more], [more, rest, first]]);
  assert.deepEqual(song.notes.map(n => n.lyric), ["悠", "悠", "悠", "", "悠"]);
  assert.deepEqual(song.notes.map(n => n.lyricIndex), [0, 0, 0, null, 1]);
  assert.throws(() => score("测试", 90, "悠", [[more]]), /延音/);
  assert.throws(() => score("测试", 90, "悠", [[first, rest, more]]), /延音/);
  assert.throws(() => score("测试", 90, "悠", [[first, first]]), /不匹配/);
});

test("内置曲目逐字对齐，续音沿用前一个字，休止处留空", () => {
  for (const song of SCORES) {
    let cursor = -1;
    for (const note of song.notes) {
      const hasLyric = note.key !== null && !note.lyricless;
      if (hasLyric && !note.extend) cursor++;
      assert.equal(note.lyricIndex, hasLyric ? cursor : null);
      assert.equal(note.lyric.length, hasLyric ? 1 : 0);
    }
  }
});
