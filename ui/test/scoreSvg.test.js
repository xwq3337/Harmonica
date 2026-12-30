import test from "node:test";
import assert from "node:assert/strict";
import { SCORES, readSheet } from "../src/scores.js";
import { overlaySvg, scoreSvg } from "../src/scoreSvg.js";

test("浮窗只移除白底，下载版保留白底和全部谱面标记", () => {
  const svg = scoreSvg(SCORES[0]);
  const overlay = overlaySvg(svg);
  assert.match(svg, /<rect [^>]+fill="white"/);
  assert.doesNotMatch(overlay, /<rect/);
  assert.equal(overlay, svg.replace(/<rect [^>]+\/>/, ""));
});

test("每首内置简谱均可导出，不改变演奏数据", () => {
  for (const song of SCORES) {
    const before = JSON.stringify(song.notes);
    const svg = scoreSvg(song);
    assert.ok(svg.includes("<title>" + song.title + "</title>"));
    assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
    assert.equal(JSON.stringify(song.notes), before);
    assert.equal((svg.match(/font-size="32"/g) ?? []).length, song.notes.filter(n => !n.grace).length);
  }
});

test("同桌的你导出保留 6/8 拍、四分音符速度和转调", () => {
  const svg = scoreSvg(SCORES.find(song => song.title === "同桌的你"));
  assert.match(svg, /1=D\s+6\/8/);
  assert.match(svg, /♩ = 105/);
  assert.match(svg, /1=E/);
  assert.doesNotMatch(svg, /6\/4/);
});

test("导出时还原倚音、续唱、临时记号并转义标题", () => {
  const song = readSheet({ title: "<&>", key: "C", tonic: 0, bpm: 72, music: "(2)#1 ~b3 0 0 |唱" });
  const svg = scoreSvg(song);
  assert.match(svg, /&lt;&amp;&gt;/);
  assert.equal((svg.match(/唱/g) ?? []).length, 1);
  assert.match(svg, /♭/);
  assert.match(svg, /♯/);
  assert.match(svg, / Q/);
});

test("念白有节奏和文字，不会触发琴键", () => {
  const song = SCORES.find(s => s.title === "Susan 说");
  const spoken = song.notes.filter(n => n.spoken);
  assert.deepEqual(spoken.map(n => n.key), [null, null, null]);
  assert.equal(spoken.map(n => n.lyric).join(""), "苏三说");
  assert.equal(scoreSvg(song).match(/×/g).length, 3);
});
