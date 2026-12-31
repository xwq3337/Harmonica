import test from "node:test";
import assert from "node:assert/strict";
import { SCORES, readSheet } from "../src/scores.js";
import { scoreSvg } from "../src/scoreSvg.js";
import { transposeScore } from "../src/transpose.js";
import { keyForPitch, practiceFingering, relativePitch } from "../src/tuning.js";

const neutral = { transpose: 0, halfStep: false, mouse: 0 };

test("发如雪从原调选 C，谱面、八度点与高音 2 指法完全不变", () => {
  const source = SCORES.find(song => song.title === "发如雪");
  const song = transposeScore(source, 0);
  assert.equal(song.tonic, -12);
  assert.equal(scoreSvg(song), scoreSvg(source));
  assert.deepEqual(practiceFingering(song.notes[0], neutral), { key: 1, mouse: 2 });
});

test("选择相同调名保留原谱，包括临时升降号和中途转调", () => {
  for (const source of SCORES) {
    const sameKey = (source.tonic + 12) % 12;
    assert.equal(transposeScore(source, sameKey), source, source.title);
  }
});

test("相同调名的谱子在不同播放八度下，换算出的游戏指法一致", () => {
  const sheet = { title: "测试", bpm: 80, key: "D", music: "_6 1 #4 A" };
  const lower = readSheet({ ...sheet, tonic: -10 });
  const upper = readSheet({ ...sheet, tonic: 2 });
  for (let target = 0; target < 12; target++) {
    const a = transposeScore(lower, target);
    const b = transposeScore(upper, target);
    assert.equal(scoreSvg(a), scoreSvg(b));
    assert.deepEqual(a.notes.map(relativePitch), b.notes.map(relativePitch));
  }
  const inC = transposeScore(lower, 0);
  assert.equal(keyForPitch(inC.notes[1], neutral), 1);
  assert.equal(relativePitch(inC.notes[3]), 14);
});

test("按首调差值换算，不取最近八度，G 转 C 为 +7，C 转 G 为 -7", () => {
  const sheet = { title: "测试", bpm: 80, music: "1 2 3 0" };
  const g = readSheet({ ...sheet, key: "G", tonic: -5 });
  const c = readSheet({ ...sheet, key: "C", tonic: -12 });
  const inC = transposeScore(g, 0);
  assert.equal(relativePitch(inC.notes[0]), 7);
  assert.equal(keyForPitch(inC.notes[0], neutral), 4);
  assert.equal(relativePitch(transposeScore(c, 7).notes[0]), -7);
  assert.equal(relativePitch(transposeScore(g, 2).notes[0]), 5);
});

test("D 调换为游戏 C 调，1 改按 X，转调后继续用 C 调指法", () => {
  const source = readSheet({ title: "测试", bpm: 80, tonic: 2, key: "D", music: "1 2 3 0\n@4\n1 2 3 0" });
  const song = transposeScore(source, 0);
  assert.equal(song.notation, "1=C");
  assert.equal(keyForPitch(song.notes[0], neutral), 1);
  assert.equal(keyForPitch(song.notes[4], neutral), 2);
  assert.deepEqual(song.notes.map(n => n.key), [1, 2, 3, null, 2, 3, 4, null]);
  assert.equal(song.notes[2].accidental, 1);
  const svg = scoreSvg(song);
  assert.match(svg, /1=C/);
  assert.match(svg, /♯/);
  assert.doesNotMatch(svg, /1=D|1=E/);
  assert.equal(transposeScore(source, null), source);
  assert.equal(source.notes[0].key, 0);
});

test("12 个首调逐音保留原谱绝对音高和时值，超出面板范围时明确提示", () => {
  for (const source of SCORES) {
    for (let tonic = 0; tonic < 12; tonic++) {
      const song = transposeScore(source, tonic);
      assert.equal(song.notes.length, source.notes.length);
      const shift = (source.tonic + 12) % 12 - tonic;
      song.notes.forEach((note, i) => {
        const original = source.notes[i];
        assert.equal(note.tonic, shift === 0 ? original.tonic : source.tonic - shift);
        assert.equal(note.beats, original.beats);
        assert.equal(note.tied, original.tied);
        if (original.key === null) return assert.equal(note.key, null);
        const pitch = original.tonic + relativePitch(original);
        assert.equal(note.tonic + relativePitch(note), pitch, source.title);
        const guide = practiceFingering(note, neutral);
        if (pitch - note.tonic < -24 || pitch - note.tonic > 37) {
          assert.equal(guide.outOfRange, true);
          return;
        }
        const transpose = guide.transpose ?? 0;
        const { key, mouse } = practiceFingering(note, { ...neutral, transpose });
        assert.notEqual(key, null);
        assert.equal(keyForPitch(note, { ...neutral, transpose, mouse }), key);
      });
    }
  }
});
