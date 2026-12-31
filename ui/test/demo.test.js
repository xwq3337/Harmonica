import test from "node:test";
import assert from "node:assert/strict";
import { playScore, scoreEvents } from "../src/demo.js";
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
  return { events, run: (song, from) => playScore(song, { ...handlers, from }, clock), tick: (ms) => t.mock.timers.tick(ms) };
}

test("示范从起点立即发声，高亮沿用原谱位置，延音与休止同步", t => {
  const { events, run, tick } = setup(t);
  const pitch = { key: 3, accidental: 1, octave: -1, tonic: 5 };
  const note = { ...pitch, beats: 1, bpm: 120 };
  const song = { bpm: 60, notes: [
    { key: 0, beats: 2 }, { key: null, beats: 1 }, note,
    { ...note, tied: true }, { key: null, beats: 1 },
  ] };
  assert.deepEqual(scoreEvents(song, 2), [
    { at: 0, name: "start_note", payload: pitch },
    { at: 1000, name: "release_note", payload: { key: 3 } },
  ]);
  run(song, 2);
  assert.deepEqual(events, [["down", 3, 1, -1], ["step", 2]]);
  tick(500);
  assert.deepEqual(events.slice(2), [["step", 3]]);
  tick(500);
  assert.deepEqual(events.slice(3), [["up", 3], ["step", 4]]);
  tick(1000);
  assert.deepEqual(events.at(-1), ["end"]);
});

test("桌面后台演奏与前台逐音换键一致，休止和最后一音松键，连音不重按", () => {
  for (const song of SCORES) {
    const queue = scoreEvents(song);
    let index = 0;
    let at = 0;
    let active = null;
    for (const note of song.notes) {
      if (note.key === null && active !== null) {
        assert.deepEqual(queue[index++], { at, name: "release_note", payload: { key: active } });
      } else if (note.key !== null && !note.tied) {
        const { key, accidental, octave, tonic } = note;
        assert.deepEqual(queue[index++], { at, name: "start_note", payload: { key, accidental, octave, tonic } });
      }
      active = note.key;
      at += note.beats * 60000 / note.bpm;
    }
    if (active !== null) assert.deepEqual(queue[index++], { at, name: "release_note", payload: { key: active } });
    assert.equal(index, queue.length);
  }
});

test("逐音按键和抬键，重复同音重按，休止空拍，停止后取消后续按键", (t) => {
  const { events, run, tick } = setup(t);
  const note = { key: 2, beats: 1, accidental: 1, octave: -1 };
  const cancel = run({ bpm: 60, notes: [note, { key: null, beats: 1 }, note, note] });
  tick(860);
  assert.deepEqual(events, [["down", 2, 1, -1], ["step", 0]]);
  tick(140);
  tick(1000);
  tick(860);
  tick(140);
  cancel();
  tick(5000);
  assert.deepEqual(events, [
    ["down", 2, 1, -1], ["step", 0], ["up", 2],
    ["step", 1],
    ["down", 2, 1, -1], ["step", 2], ["up", 2],
    ["down", 2, 1, -1], ["step", 3], ["up", 2],
  ]);
});

test("延音跨小节持续按住，到换音拍点直接切换，只有休止留空", (t) => {
  const { events, run, tick } = setup(t);
  const a = { key: 0, accidental: 0, octave: 0, beats: 0.25 };
  run({ bpm: 60, notes: [
    a, { ...a, tied: true, startsBar: true, beats: 0.75 },
    { ...a, key: 1 }, { key: null, beats: 0.5 }, a,
  ] });
  tick(250);
  tick(749);
  assert.deepEqual(events, [["down", 0, 0, 0], ["step", 0], ["step", 1]]);
  tick(1);
  assert.deepEqual(events.slice(-3), [["up", 0], ["down", 1, 0, 0], ["step", 2]]);
  tick(250);
  tick(499);
  assert.deepEqual(events.slice(-2), [["up", 1], ["step", 3]]);
  tick(1);
  tick(250);
  assert.deepEqual(events.slice(-4), [["down", 0, 0, 0], ["step", 4], ["up", 0], ["end"]]);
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
      const hasLyric = (note.key !== null || note.spoken) && !note.lyricless;
      if (hasLyric && !note.extend) cursor++;
      assert.equal(note.lyricIndex, hasLyric ? cursor : null);
      if (hasLyric) assert.match(note.lyric, /^(?:\p{Script=Han}|YE|WO|HO|oh|Oh|Su|san|Yeah|Sam|hu|hi|bye|o|k|la|tte|ca|fe|Me|lo|dy)$/u);
      else assert.equal(note.lyric, "");
    }
  }
});
