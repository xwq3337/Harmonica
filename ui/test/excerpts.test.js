import test from "node:test";
import assert from "node:assert/strict";
import { SCORES, displayedOctave, NUMERALS, readSheet } from "../src/scores.js";
import { playScore } from "../src/demo.js";
import { createKeys } from "../src/keys.js";
import { scoreSvg } from "../src/scoreSvg.js";
import { alternate } from "../src/sheets/melody.js";

// Tempo, first tonic (relative to C4), opening digits including rests, total beats.
const expected = {
  发如雪: [58, -12, "233323553", 72],
  遇见: [72, -5, "00053352232", 211],
  兰亭序: [72, -10, "00056121232", 296],
  传奇: [72, 4, "532356623432", 272],
  花海: [75, -3, "0012355532123", 304],
  红尘客栈: [72, -12, "353653221100", 288],
  我不难过: [64, 3, "3517655353241", 242],
  歌唱祖国: [108, 5, "5555555554321", 350.5],
  后来: [96, 0, "3211011234", 229],
  中国人民解放军进行曲: [120, 0, "11111111355616501", 120],
  月亮代表我的心: [72, 1, "5532136642177005135173505", 264],
  爱错: [76, 0, "6313451512315521750111765", 281],
  这世界那么多人: [72, -2, "00051123516532165", 300],
  想你的夜: [68, -8, "05301201223032110", 257],
  落叶归根: [72, -4, "35436713335436713", 302],
  Lalaland: [130, 0, "666771777112333553111331", 44],
  生生世世爱: [180, 4, "031766765667656777317", 530],
  春节序曲: [70, -5, "3235616313765356565", 72],
  遗憾: [65, 4, "035556555532112304443555321", 176],
  圣诞快乐圣劳伦斯先生: [72, -10, "32363232363232353232353221252121", 416],
  爱的就是你: [110, -7, "005561116766555523", 445],
  眼泪成诗: [70, 0, "002353600235355235", 156],
  诀别书: [96, -7, "632300000521200000", 432],
  "Susan 说": [96, -3, "52166523612321", 256],
  爱我还是他: [68, -1, "54331754356507", 264],
  你不知道的事: [72, 1, "35153515461646", 388],
  心中的日月: [76, 3, "00532053205322", 192],
  今天你要嫁给我: [72, -3, "333323213333333333452211600", 284],
  雨天: [85, -12, "0112354331012311005614", 68],
  青花瓷: [54, -3, "000565323216623215523", 212],
  浏阳河: [76, -6, "5616533565111256532312165", 124],
  红豆: [64, 0, "3522521106716552533", 226],
  凉凉: [72, 5, "11171711117127777676777767656", 328],
  同桌的你: [105, 2, "5553457655234444112255553457", 297],
  新闻联播片头曲: [60, -7, "111111051531515763", 32],
  北京欢迎你: [80, 2, "35323233261322216123532", 344],
  出现又离开: [64, -3, "013235713432310056110562205611", 245],
  千年等一回: [90, -5, "561266323215656126", 115.5],
  恭喜发财: [132, -3, "235323216235323261", 272],
  因为你: [96, -5, "0000000000000000032301", 336],
  我怀念的: [70, 4, "023655023365023622", 326],
  读心术: [85, 4, "355670351100123556", 372],
  大鱼: [70, 1, "323632373231753236", 338],
  Melody: [70, 4, "033333355434002222", 136],
};

const find = title => SCORES.find(song => song.title === title);
const lyrics = title => find(title).notes.filter(n => !n.extend).map(n => n.lyric).join("");

test("全部简谱均已载入，保留分段顺序、反复和结束句", () => {
  assert.deepEqual(SCORES.map(s => s.title), Object.keys(expected));
  assert.ok(lyrics("发如雪").endsWith("红尘"));
  assert.equal(find("发如雪").excerpt, true);
  assert.ok(lyrics("红尘客栈").match(/^天涯.*剑出鞘.*檐下.*剑出鞘.*多娇/));
  assert.equal(lyrics("遇见").split("阴天").length - 1, 2);
  assert.ok(lyrics("歌唱祖国").match(/越过高山.*我们勤劳.*东方太阳/));
  assert.ok(lyrics("后来").endsWith("那个女孩"));
  assert.ok(lyrics("花海").endsWith("爱已不存在"));
  assert.ok(lyrics("兰亭序").endsWith("提醒你爱谁"));
  assert.ok(lyrics("我不难过").endsWith("最后的宽容"));
  assert.deepEqual([...new Set(find("传奇").notes.map(n => n.tonic))], [4, 8]);
  assert.ok(lyrics("中国人民解放军进行曲").endsWith("向全国的解放"));
  assert.match(lyrics("月亮代表我的心"), /情也真.*情不移.*一个吻.*看一看月亮代表我的心$/);
  assert.match(lyrics("爱错"), /北风.*翻开回忆.*在这少了你的世界.*从来没想过.*从来没想过/);
  assert.match(lyrics("这世界那么多人"), /晚风中闪过.*笑声中浮过.*出神$/);
  assert.equal(lyrics("想你的夜").split("回到原点").length - 1, 3);
  assert.equal(lyrics("落叶归根").split("举头望无尽灰云").length - 1, 2);
  assert.equal(find("月亮代表我的心").assumed, true);
  assert.equal(find("爱错").assumed, true);
});

test("出现又离开两页衔接，保留倚音、跨小节延唱和尾句三十二分音符", () => {
  const song = find("出现又离开");
  assert.ok(!song.excerpt && song.assumed);
  assert.equal(song.meter, 2);
  assert.equal(song.notation, "1=A");
  const bars = [];
  for (const n of song.notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.deepEqual(bars[0].map(n => n.beats), [0.5, 0.5]);
  assert.equal(bars[64].at(-1).lyric, "一");
  assert.equal(bars[65][0].lyric, "派");
  assert.equal(bars[65][0].grace, true);
  assert.deepEqual(song.notes.filter(n => n.lyric === "明" && !n.extend).map(n => n.key), [4, 0]);
  assert.equal(song.notes.filter(n => n.startsBar).length, 123);
  assert.equal(song.notes.filter(n => n.grace).length, 10);
  assert.equal(song.notes.filter(n => n.tied).length, 48);
  assert.deepEqual(song.notes.filter(n => n.lyric === "hu").map(n => n.beats), [2, 0.75]);
  assert.deepEqual(song.notes.slice(-8).map(n => n.beats), [0.75, 0.125, 0.125, 1, 0.5, 0.25, 0.25, 1]);
  assert.match(lyrics(song.title), /^我跟你.*我不明白我和你.*胡言一派当天空.*我不明白我们紧紧相拥.*每一个未来都有人在hu每一个未来都有人在.*再想回来哦嗯$/);
});

test("新闻联播片头曲按首小节速度演奏，开头重复音分开起奏", () => {
  const { notes, notation } = find("新闻联播片头曲");
  assert.equal(notation, "1=F");
  assert.equal(notes.filter(n => n.startsBar).length, 8);
  assert.ok(notes.every(n => !n.lyric && !n.tied));
  assert.deepEqual(notes.slice(0, 6).map(displayedOctave), [1, 1, 1, 1, 1, 2]);
  assert.equal(notes[5].beats, 2);
  assert.equal(notes[6].key, null);
  assert.equal(notes[6].beats, 0.5);
  assert.equal(notes.at(-1).beats, 4);
});

test("北京欢迎你保留跨页延音，反复后按 D.S. 返回并进入琶音尾声", () => {
  const { notes, notation } = find("北京欢迎你");
  assert.equal(notation, "1=D");
  const bars = [];
  for (const note of notes) {
    if (note.startsBar) bars.push([]);
    bars.at(-1).push(note);
  }
  assert.equal(bars.length, 86);
  assert.ok(notes.every(n => !n.lyric));
  assert.ok(bars[20][0].tied && bars[40][0].tied);
  assert.equal(displayedOctave(bars[34][10]), 2);
  assert.deepEqual(bars.slice(45, 52), bars.slice(37, 44));
  assert.deepEqual(bars[44].map(n => n.key), [7, 2, 4]);
  assert.deepEqual(bars[52].map(n => n.key), [7, null]);
  assert.deepEqual(bars.slice(53, 85), bars.slice(12, 44));
  assert.equal(notes.filter(n => n.accidental === 1).length, 5);
  assert.equal(bars.at(-1).filter(n => n.grace).length, 3);
  assert.equal(notes.at(-1).writtenBeats, 4);
});

test("凉凉按 A B c1 A B B c2 展开，末字跨两小节只按一次", () => {
  const song = find("凉凉");
  const text = lyrics(song.title);
  const bars = song.notes.filter(n => n.startsBar);
  assert.equal(song.notation, "1=F");
  assert.equal(bars.length, 82);
  assert.deepEqual([0, 14, 30, 33, 47, 63, 79].map(i => bars[i].lyric),
    ["入", "凉", "还", "也", "凉", "凉", "吾"]);
  assert.equal(text.match(/凉凉夜色为你思念成河/g).length, 2);
  assert.match(text, /前生的恨还有几分前生的恨也曾.*凉凉三生三世.*吾生愿牵尘$/);
  assert.deepEqual(song.notes.slice(-2).map(n => [n.lyric, n.beats, n.tied]),
    [["尘", 4, false], ["尘", 4, true]]);
});

test("同桌的你按 D.C. 和 D.S. 反复，尾声从 D 转 E", () => {
  const song = find("同桌的你");
  const bars = song.notes.filter(n => n.startsBar);
  assert.equal(bars.length, 99);
  assert.equal(song.meter, 6);
  assert.equal(song.denominator, 8);
  assert.deepEqual([0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80].map(i => bars[i].lyric),
    ["", "明", "老", "谁", "", "你", "那", "谁", "从", "谁", "啦"]);
  assert.equal(song.notes.filter(n => n.grace).length, 5);
  assert.deepEqual(song.notes.filter(n => n.lyric === "遥").map(n => n.beats), [0.25, 0.25]);
  assert.equal(song.notes.filter(n => n.accidental === 1).length, 1);
  assert.equal(bars.findIndex(n => n.tonic === 4), 90);
  assert.ok(bars.slice(90).every(n => n.tonic === 4));
  assert.match(lyrics(song.title), /谁看了你的日记.*谁遇到多愁善感.*谁把它丢在风里从前.*嫁衣啦{10}$/);
});

test("6/8 按四分音符时值校验，可在曲中换拍和变速", () => {
  const sheet = { title: "测试", key: "C", tonic: 0, bpm: 90, meter: 6, denominator: 8 };
  assert.throws(() => readSheet({ ...sheet, music: "1 2 3 4 5 6" }), /第1小节/);
  const { notes } = readSheet({ ...sheet, music: "123:222 456:222\n2/4\n1-\n6/8=105\n2. 3." });
  assert.deepEqual(notes.filter(n => n.startsBar).map(n => [n.meter, n.denominator, n.bpm]),
    [[6, 8, 90], [2, 4, 90], [6, 8, 105]]);
});

test("青花瓷按反复记号换词，第二结尾再接一次副歌和尾奏", () => {
  const { notes } = find("青花瓷");
  const text = lyrics("青花瓷");
  assert.equal(notes.filter(n => n.startsBar).length, 53);
  assert.deepEqual(notes.slice(2, 5).map(n => n.beats), [0.75, 0.125, 0.125]);
  assert.deepEqual(notes.filter(n => n.grace).map(n => n.lyric), ["香", "在"]);
  assert.match(text, /^素胚勾勒.*笑意色白花青.*笑意天青色.*眼带笑意$/);
  assert.equal(text.match(/天青色等烟雨/g).length, 6);
  assert.ok(notes.slice(-4).every(n => n.key === null && n.beats === 1));
});

test("浏阳河第三遍同字同音重新起音，末句换高音后跨小节延长", () => {
  const { notes, meter, notation } = find("浏阳河");
  assert.equal(notation, "1=♯F");
  assert.equal(meter, 2);
  assert.equal(notes.filter(n => n.startsBar).length, 62);
  assert.equal(notes.filter(n => n.grace).length, 9);
  assert.match(lyrics("浏阳河"), /几十里.*五十里.*毛主席像太阳.*万年长.*万年长啊依呀依子哟$/);
  const repeated = notes.filter(n => n.lyric === "万").slice(0, 3);
  assert.deepEqual(repeated.map(n => n.extend), [false, true, true]);
  assert.ok(repeated.every(n => n.key === 0 && !n.tied));
  assert.deepEqual(notes.slice(-7, -3).map(displayedOctave), [1, 1, 1, 0]);
  assert.ok(notes.at(-2).tied);
  assert.equal(notes.at(-1).key, null);
});

test("红豆两段主歌后经两拍过门回到副歌，跳转至尾声", () => {
  const { notes, assumed } = find("红豆");
  const text = lyrics("红豆");
  assert.ok(assumed);
  assert.match(text, /^还没好好的感受雪花.*长流还没为你把红豆.*长流有时候.*细水长流$/);
  assert.equal(text.match(/我会相信/g).length, 3);
  assert.equal(notes.filter(n => n.startsBar).length, 57);
  assert.equal(notes.filter(n => n.beats === 1/3).length, 18);
  assert.deepEqual(notes.filter(n => n.meter === 2).map(n => n.beats), [1, 0.5, 0.25, 0.25]);
  assert.equal(notes.at(-1).beats, 4);
  assert.equal(displayedOctave(notes.at(-1)), 1);
});

test("雨天按 17 小节上声部跟练，完整歌词仅前两段配谱", () => {
  const { notes, excerpt, referenceLyrics } = find("雨天");
  assert.equal(excerpt, true);
  assert.equal(notes.filter(n => n.startsBar).length, 17);
  assert.equal(notes.filter(n => n.tied).length, 20);
  assert.equal(Math.max(...notes.map(displayedOctave)), 2);
  assert.deepEqual(notes.slice(-4).map(n => n.beats), [1/3, 1/3, 1/3, 4]);
  assert.equal(referenceLyrics.join("\n").split("\n").length, 31);
  assert.equal(lyrics("雨天"), referenceLyrics.slice(0, 2).join("").replace(/\s/g, ""));
  assert.ok(referenceLyrics.at(-1).endsWith("如此坚决 你却越来越远"));
});

test("今天你要嫁给我按谱面顺序切换声部，保留倚音、附点和末尾连音", () => {
  const song = find("今天你要嫁给我");
  assert.equal(song.notation, "1=A");
  const bars = [];
  for (const n of song.notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.equal(bars.length, 71);
  assert.ok(bars.every(bar => bar.reduce((sum, n) => sum + n.beats, 0) === 4));
  assert.deepEqual(bars[0].map(n => n.beats), [0.5, 0.5, 0.5, 0.5, 0.25, 0.75, 0.5, 0.5]);
  assert.match(lyrics(song.title), /^春暖的花开.*春暖的花香.*幸福的生活.*好吗夏日的热情.*冬天的忧伤.*安定的生活.*白首.*嫁给我$/);
  assert.deepEqual([bars[15], bars[39]].map(bar => bar[3].key), [2, 4]);
  assert.deepEqual(song.notes.filter(n => n.grace).map(n => n.key), [1, 3, 1]);
  assert.equal(bars[56][0].key, null);
  assert.equal(bars[56][0].beats, 1.5);
  assert.equal(song.notes.at(-1).tied, true);
  assert.equal(song.notes.at(-1).lyric, "我");
});

test("爱的就是你展开反复、D.S. 和三个结尾", () => {
  const song = find("爱的就是你");
  const text = lyrics(song.title);
  assert.equal(text.match(/失去才会懂/g).length, 2);
  assert.equal(text.match(/紧紧拥入怀里/g).length, 3);
  assert.ok(text.endsWith("真的爱的就是你"));
  assert.equal(song.notes.filter(n => n.accidental === -1).length, 2);
  const lengths = [];
  for (const n of song.notes) {
    if (n.startsBar) lengths.push(0);
    lengths[lengths.length - 1] += n.beats;
  }
  assert.deepEqual(lengths.filter(n => n !== 4), [2, 3]);
});

test("两份钢琴谱按页连接，保留三连音、连音线和高音尾声", () => {
  const tears = find("眼泪成诗").notes;
  assert.equal(tears.filter(n => n.startsBar).length, 39);
  assert.equal(tears.filter(n => n.beats === 1/3).length, 12);
  assert.equal(tears.filter(n => n.startsBar)[3].tied, true);
  const farewell = find("诀别书").notes;
  const bars = farewell.filter(n => n.startsBar);
  assert.equal(bars.length, 108);
  assert.deepEqual(bars.slice(-4).map(displayedOctave), [1, 2, 2, 2]);
  assert.equal(bars.at(-1).key, 4);
  assert.ok(farewell.some(n => n.accidental === 1));
});

test("遗憾按 A b A b b c 演奏，保留三连音、一字多音与尾句变化", () => {
  const song = find("遗憾");
  assert.equal(song.meter, 2);
  assert.equal(song.notation, "1=E");
  assert.equal(song.notes.filter(n => n.startsBar).length, 88);
  assert.equal(song.notes.filter(n => n.beats === 1/3).length, 27);
  assert.deepEqual(song.notes.slice(0, 5).map(n => n.beats), [0.5, 0.25, 0.25, 0.75, 0.25]);
  const text = lyrics(song.title);
  assert.match(text, /^别再说.*与其让你在我怀中.*别再说.*与其让你在我怀中.*与其让你在我怀中/);
  assert.ok(text.endsWith("莫非要你尝尽了苦悲才懂真情可贵才懂真情可贵"));
});

test("圣诞快乐圣劳伦斯先生保留跨小节延音、临时升号、还原音和倍高音", () => {
  const song = find("圣诞快乐圣劳伦斯先生");
  assert.equal(song.meter, 4);
  assert.equal(song.notation, "1=D");
  const bars = [];
  for (const n of song.notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.equal(bars.length, 104);
  assert.equal(bars[25][0].tied, true);
  assert.deepEqual(bars[55].slice(-4).map(n => [n.accidental, n.tied]),
    [[1, false], [1, true], [1, true], [0, false]]);
  assert.deepEqual(bars[96].map(displayedOctave), [2, 2]);
  assert.deepEqual(bars.at(-1).map(n => n.beats), [1, 0.5, 0.5, 2]);
});

test("生生世世爱保留弱起、两个前奏结尾、第二段变奏和返记号", () => {
  const song = find("生生世世爱");
  assert.equal(song.assumed, true);
  assert.equal(song.notation, "1=E");
  const bars = [];
  for (const n of song.notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.deepEqual(bars[0].map(n => n.beats), [0.5, 0.5, 0.5, 0.5]);
  assert.deepEqual(bars.slice(1, 8), bars.slice(9, 16));
  assert.equal(bars[17][0].tied, true);
  assert.equal(bars[17][0].beats, 4);
  assert.match(lyrics(song.title), /爱还没来.*爱恨纠缠.*爱还没来.*为情所困.*星光代替.*为情所困.*感动留住$/);
  assert.equal(song.notes.at(-1).beats, 4);
});

test("春节序曲按上声部演奏，低八度再现，尾奏琶音延至第十八小节", () => {
  const { notes, notation } = find("春节序曲");
  assert.equal(notation, "1=G");
  const bars = [];
  for (const n of notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.equal(bars.length, 18);
  assert.deepEqual(bars[0].map(n => n.beats), [0.5, 1, 0.5, 1.5, 0.5]);
  assert.ok(bars[8].every(n => displayedOctave(n) === -1));
  assert.deepEqual(bars[16].slice(-3).map(n => n.beats), [0.125, 0.125, 1.75]);
  assert.equal(bars[17][0].tied, true);
  assert.deepEqual(bars[17].map(n => n.key), [4, null, null, null]);
});

test("Lalaland 第一页保留高声部的附点、连音和十六分休止", () => {
  const song = find("Lalaland");
  assert.equal(song.meter, 4);
  assert.equal(song.excerpt, true);
  const bars = [];
  for (const n of song.notes) {
    if (n.startsBar) bars.push([]);
    bars.at(-1).push(n);
  }
  assert.equal(bars.length, 11);
  assert.deepEqual(bars.slice(0, 4), bars.slice(4, 8));
  for (const bar of bars.slice(0, 8)) {
    assert.deepEqual(bar.map(n => n.beats), [1, 1, 0.75, 0.25, 0.5, 0.5]);
    assert.deepEqual(bar.map(n => n.tied), [false, false, false, false, true, false]);
  }
  assert.ok(bars[2].every(n => displayedOctave(n) === 1));
  for (const bar of bars.slice(8)) {
    assert.deepEqual(bar.map(n => n.beats), [0.5, 0.5, 0.5, 0.25, 0.25, 0.25, 0.25, 0.5, 0.5, 0.5]);
    assert.equal(bar[5].key, null);
  }
  assert.equal(displayedOctave(song.notes.at(-1)), -1);
});

test("月亮代表我的心保留前奏、半拍休止、间奏、两个结尾和跨小节尾音", () => {
  const moon = find("月亮代表我的心").notes;
  const bars = [];
  for (const note of moon) {
    if (note.startsBar) bars.push([]);
    bars.at(-1).push(note);
  }
  assert.equal(bars.length, 66);
  assert.ok(bars.every(bar => bar.reduce((sum, n) => sum + n.beats, 0) === 4));
  assert.equal(moon.findIndex(n => n.lyric), 15);
  assert.deepEqual(bars[8].map(n => n.beats), [1.5, 0.5, 0.5, 0.5, 0.5, 0.5]);
  assert.equal(bars[8][3].key, null);
  assert.ok(bars.slice(36, 43).flat().every(n => n.lyricless));
  assert.equal(lyrics("月亮代表我的心").split("轻轻的一个吻").length - 1, 2);
  assert.equal(lyrics("月亮代表我的心").split("你去想一想").length - 1, 3);
  assert.equal(moon.at(-2).tied, true);
  assert.equal(moon.at(-1).key, null);
});

test("倚音与主音共享一字和原拍长，转调和尾段变速不丢拍", () => {
  const { notes } = readSheet({ title: "测试", bpm: 72, tonic: 1, key: "♭D", music: "(_5)1. 0:2 0- |甲" });
  assert.deepEqual(notes.slice(0, 2).map(n => [n.lyric, n.extend, n.beats]),
    [["甲", false, 0.125], ["甲", true, 1.375]]);
  const coda = find("落叶归根").notes.filter(n => n.bpm === 60);
  assert.ok(Math.abs(coda.reduce((sum, n) => sum + n.beats, 0) - 26) < 1e-6);
  assert.equal(coda.filter(n => n.meter === 2).reduce((sum, n) => sum + n.beats, 0), 2);
  assert.equal(coda.at(-1).meter, 4);
});

test("爱错按新谱在副歌弱起处转调，保留桥段升音和降 E 调尾奏", () => {
  const notes = find("爱错").notes;
  const changes = [];
  let beat = 0;
  notes.forEach((note, i) => {
    if (note.tonic !== notes[i - 1]?.tonic) changes.push([beat, note.tonic]);
    beat += note.beats;
  });
  assert.deepEqual(changes, [[0, 0], [47, 2], [92, 0], [131, 2], [195, 3]]);
  assert.equal(lyrics("爱错").split("从来没想过").length - 1, 4);
  assert.match(lyrics("爱错"), /世界oh找不回那些感觉/);
  assert.ok(notes.some(n => n.lyric === "去" && n.accidental === 1 && n.tied));
  assert.equal(notes.slice(-17).filter(n => n.accidental === -1).length, 2);
  assert.equal(notes.at(-1).beats, 4);
});

test("保留附点、三连音、升降记号、低音和倍高音", () => {
  assert.deepEqual(find("发如雪").notes.slice(0, 4).map(n => n.beats), [0.5, 0.25, 0.25, 1]);
  assert.ok(find("发如雪").notes.some(n => displayedOctave(n) === 2 && n.lyric === "月"));
  assert.ok(find("遇见").notes.some(n => displayedOctave(n) === -1 && n.lyric === "年"));
  assert.ok(find("我不难过").notes.some(n => n.accidental === 1));
  assert.equal(find("我不难过").notes.filter(n => n.beats === 1/3).length, 6);
  assert.ok(find("后来").notes.some(n => n.accidental === -1));
  assert.equal(find("歌唱祖国").meter, 2);
  assert.ok(find("歌唱祖国").notes.some(n => n.beats === 0.75));
  assert.ok(find("这世界那么多人").notes.some(n => displayedOctave(n) === 2 && n.key === 2));
  assert.ok(find("落叶归根").notes.some(n => n.accidental === -1 && n.octave === 1));
});

test("普通小节缺拍和歌词错位在载入时报错", () => {
  const base = { title: "测试", bpm: 60, tonic: 0, key: "C" };
  assert.throws(() => readSheet({ ...base, music: "0 0 0" }), /小节/);
  assert.throws(() => readSheet({ ...base, music: "0 0 0 1 |甲乙" }), /小节/);
});

for (const [title, [bpm, tonic, opening, total]] of Object.entries(expected)) {
  test(title + "：完整模拟按键、换音、休止和延音，检查累计时长", () => {
    const song = find(title);
    assert.equal(song.bpm, bpm);
    assert.equal(song.tonic, tonic);
    assert.equal(song.notes.map(n => NUMERALS[n.key] ?? "0").join("").slice(0, opening.length), opening);
    let now = 0;
    let pending;
    const clock = {
      performance: { now: () => now },
      setTimeout(fn, ms) { pending = { fn, at: now + ms }; },
      clearTimeout() { pending = undefined; },
    };
    // Use the real keyboard state machine with a separate visual timeout.
    const keys = createKeys(() => {}, { ...clock, setTimeout() {}, clearTimeout() {} });
    let key;
    let index = 0;
    let beats = 0;
    let elapsed = 0;
    let finished = false;
    const checkTime = () => assert.ok(Math.abs(now - elapsed) < 1.001, title + " 第" + index + "音");
    playScore(song, {
      press(value, source, note) {
        checkTime();
        assert.equal(key, undefined);
        assert.equal(note, song.notes[index]);
        assert.ok(!note.tied);
        assert.equal(keys.down(value, source), true);
        key = value;
      },
      release(source, replacing) {
        checkTime();
        assert.ok(!song.notes[index]?.tied);
        assert.equal(replacing, song.notes[index]?.key != null);
        assert.equal(keys.up(source), key);
        key = undefined;
      },
      highlight(position, timing) {
        checkTime();
        assert.equal(position, index);
        const n = song.notes[index++];
        assert.equal(key ?? null, n.key);
        assert.ok(n.key === null || (n.key >= 0 && n.key <= 7));
        assert.ok(n.octave >= -1 && n.octave <= 2 && Math.abs(n.accidental) <= 1);
        assert.ok(n.tonic >= -12 && n.tonic <= 11);
        const duration = n.beats * 60000 / n.bpm;
        assert.ok(Math.abs(timing.start - elapsed) < 1e-6);
        assert.ok(Math.abs(timing.duration - duration) < 1e-6);
        elapsed += duration;
        beats += n.beats;
      },
      finish() { checkTime(); finished = true; },
    }, clock);
    while (pending) {
      const { fn, at } = pending;
      pending = undefined;
      now = at;
      fn();
    }
    assert.ok(finished);
    assert.equal(key, undefined);
    assert.equal(index, song.notes.length);
    assert.ok(Math.abs(beats - total) < 1e-6);
    const expectedMs = title === "落叶归根" ? 256000 : total * 60000 / bpm;
    assert.ok(Math.abs(elapsed - expectedMs) < 1e-6);
  });
}

test("千年等一回保留原谱两处不规则小节及跨小节延音", () => {
  const song = find("千年等一回");
  assert.equal(song.notation, "1=G");
  const bars = [];
  for (const note of song.notes) {
    if (note.startsBar) bars.push(0);
    bars[bars.length - 1] += note.beats;
  }
  assert.equal(bars.length, 29);
  assert.deepEqual(bars.flatMap((beats, i) => beats === 4 ? [] : [[i + 1, beats]]), [[17, 4.5], [20, 3]]);
  assert.ok(song.notes.some(n => n.startsBar && n.tied && n.lyric === "泪"));
});

test("恭喜发财按三段歌词展开不同结尾，口白不分配音高", () => {
  const song = find("恭喜发财");
  assert.equal(song.notation, "1=A");
  assert.match(lyrics(song.title), /脑袋我祝尊敬.*豪宅大摇.*豪迈恭喜发财我祝大家.*人才大摇.*豪迈我恭喜你发财.*礼多人不怪$/);
  const spoken = song.notes.filter(n => n.spoken);
  assert.equal(spoken.map(n => n.lyric).join(""), "恭喜发财");
  assert.ok(spoken.every(n => n.key === null && n.beats === 1));
  assert.ok(song.notes.at(-1).tied);
});

test("因为你按反复展开两段歌词，保留前奏、间奏与尾声", () => {
  const song = find("因为你");
  assert.equal(song.assumed, true);
  assert.equal(song.notation, "1=G");
  const bars = [];
  for (const note of song.notes) {
    if (note.startsBar) bars.push([]);
    bars.at(-1).push(note);
  }
  assert.equal(bars.length, 84);
  assert.deepEqual(bars.flatMap((bar, i) => bar.every(n => n.key === null) ? [i + 1] : []),
    [1, 2, 3, 4, 53, 54, 55, 56, 84]);
  const words = lyrics(song.title);
  assert.match(words, /友人对我hi.*又说bye.*是不是你错.*好事会变坏.*写一首歌填一首诗/);
  assert.equal(words.match(/也许是天气/g).length, 3);
  assert.ok(words.endsWith("因为我和你".repeat(4)));
  assert.ok(bars[64][0].tied && bars[64][0].lyric === "命");
});

test("我怀念的保留两拍弱起、两个反复结尾和第 51 小节转调", () => {
  const song = find("我怀念的");
  const bars = [];
  for (const note of song.notes) {
    if (note.startsBar) bars.push([]);
    bars.at(-1).push(note);
  }
  assert.equal(bars.length, 82);
  assert.equal(bars[0].reduce((sum, n) => sum + n.beats, 0), 2);
  const verse = start => bars.slice(start, start + 14).flat()
    .map(n => [n.key, n.octave, n.accidental, n.beats, n.lyric, n.tied]);
  assert.deepEqual(verse(13), verse(33));
  assert.match(lyrics(song.title), /胸口谁记得谁忘了想问.*胸口谁忘了我怀念.*没有哭没有说$/);
  // 原谱第 51 小节之前多演奏了第 13–26 小节。
  assert.ok(bars.slice(0, 65).flat().every(n => n.tonic === 4));
  assert.ok(bars.slice(65).flat().every(n => n.tonic === 5));
  assert.equal(bars[70][0].lyric, "动");
  assert.ok(bars[71].some(n => n.tied && n.accidental === 1));
});

test("读心术全曲 6/8，第 100 小节转降 G 调", () => {
  const { notes } = find("读心术");
  assert.ok(notes.every(n => n.meter === 6 && n.denominator === 8));
  const starts = notes.filter(n => n.startsBar);
  assert.equal(starts.length, 124);
  assert.equal(starts[98].tonic, 4);
  assert.equal(starts[99].tonic, 6);
  assert.match(scoreSvg(find("读心术")), /1=♭G/);
  assert.equal(starts.at(-1).tonic, 6);
  assert.match(lyrics("读心术"), /以为就会ok.*稀释我的latte.*街角cafe/);
  assert.equal(lyrics("读心术").match(/有多远/g).length, 3);
});

test("大鱼两遍副歌分词，间奏末尾短暂换拍后进入高音段", () => {
  const { notes } = find("大鱼");
  assert.match(lyrics("大鱼"), /怕你飞远去.*海底海浪.*看你飞远去.*最初的相遇啊/);
  const starts = notes.filter(n => n.startsBar);
  assert.equal(starts.length, 85);
  assert.deepEqual(starts.slice(66, 69).map(n => n.meter), [4, 2, 4]);
  assert.ok(starts[67].tied);
  assert.equal(displayedOctave(notes.at(-1)), 2);
});

test("Melody 节选按两个结尾展开，第三行变体单独解析", () => {
  const song = find("Melody");
  assert.ok(song.excerpt && song.assumed);
  assert.match(lyrics("Melody"), /终于明白.*珍惜当时无法.*如此熟悉.*珍惜$/);
  assert.equal(song.notes.filter(n => n.startsBar && n.meter === 2).length, 2);
  assert.ok(song.notes.some(n => n.beats === 0.125 && !n.grace));
  const variant = readSheet(alternate);
  assert.equal(variant.notes.filter(n => n.startsBar).length, 7);
  assert.equal(variant.notes.filter(n => !n.extend).map(n => n.lyric).join("").slice(0, 9), "Melody你是我");
});
