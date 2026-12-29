import test from "node:test";
import assert from "node:assert/strict";
import { beatLabel, scoreDisplay } from "../src/scoreDisplay.js";
import { readSheet, SCORES } from "../src/scores.js";

test("同音延长显示总拍数，换字和独立重复同字仍显示各自的起音", () => {
  const { notes } = readSheet({ title: "测试", bpm: 60, tonic: 0, key: "C",
    music: "1:2 ~1 1 1 0:2 |甲乙乙" });
  const { cells, positions } = scoreDisplay(notes);
  assert.deepEqual(cells.map(n => [n.lyric, beatLabel(n.beats)]),
    [["甲", "3/2"], ["乙", "1"], ["乙", "1"], ["", "1/2"]]);
  assert.deepEqual(positions[1], { index: 0, offset: 0.5 });
  assert.equal(notes[0].beats, 0.5);
});

test("跨小节的同字弧线包含中间的延长音，止于换字之前", () => {
  const { notes } = readSheet({ title: "测试", bpm: 60, tonic: 0, key: "C",
    music: "0 0 1 ~2 |甲\n~2 ~3 3 0 |乙" });
  const { cells } = scoreDisplay(notes);
  assert.equal(cells[2].span, 2);
  assert.equal(cells[2].bars, 1);
  assert.equal(cells[3].beats, 2);
  assert.equal(cells[4].startsBar, true);
});

test("所有曲目的显示时值、歌词位置和跟练按键保持一致", () => {
  for (const { notes } of SCORES) {
    const { cells, positions } = scoreDisplay(notes);
    const sum = list => list.reduce((a, n) => a + n.beats, 0);
    assert.ok(Math.abs(sum(notes) - sum(cells)) < 1e-6);
    assert.deepEqual(cells.map(n => n.key), notes.filter(n => !n.tied).map(n => n.key));
    notes.forEach((note, i) => {
      const cell = cells[positions[i].index];
      if (!note.lyricless) assert.equal(note.lyricIndex, cell.lyricIndex);
      assert.ok(positions[i].offset + note.beats <= cell.beats + 1e-8);
    });
  }
});
