const riff = "667 65 667 65";
const answer = "6:2 7 7:2 73 A7";
const climb = `
B:2 C C:2 C AB
C B A B7
`;
const run = `
${climb}
7. 6:2 ~6. A:2
7. A:2 B AC
`;
const intro = `
${riff}
${answer}
${riff}
${run}
`;
const firstEnding = "CDC BC C A7";

// The sheet specifies ten bars of interlude / rap without written notes.
const verse = `
3- 0 21 |爱还没
_7- 0 12 |来天地
3 03 2~3 21 |间风云忽然
_7- 0 1 |变有
2- 0 01 |情有
22:31 ~22 2:2 4 2:2 |义的人都要回
3- 0 0 |来
0 0 0 0
3- 0 21 |爱总会
_7- 0 12 |来生死
33:31 ~33 3 21 |注定的来世再
~1 _7- 0 |爱
2- 0 01 |都等
22:31 ~22 2:2 4 2:2 |了太久苦心无
3- 0 0 |奈
`;

const refrain = (a, b, c, d, e, f) => `
3 21:31 3. 1:2 |${a}
2 21:31 2. 1_7:11 |${b}
_6~_6:31 _6_7 1:2 3 1:2 |${c}
2. 3:2 3. 3:2 |${d}
4 32:31 2. 2:2 |${e}
3 21:31 1. _6:2 |${f}
`;

const first = `
${refrain("爱恨纠缠的", "生生世世心底", "执着的信念为", "你存在多", "遥远的路都", "阻挡不住再")}
_6~_7 _71 2 13 |次拥有没距离
~34 23 ~3- |的温度
${refrain("失去自由的", "生生世世因为", "不懂相拥错过", "了最爱送", "一剑祝福再", "默默相助恐")}
_6~_7 _71 2 13 |怕没以后不自
~3~2 2~1 1~_7 _7~_6 |觉留退
_6- 0 0 |路
`;

// The small alternative staff supplies the second pass. The last bracket
// repeats the closing lyric after the instrumental turnaround.
const second = `
${refrain("为情所困的", "生生世世伤也", "被伤命中成双", "的伤害等", "不到日出一", "个人孤独让")}
_6 _71 2 14 |星光代替我伴
~43 23 ~3- |你远走
${refrain("黑白轮回的", "生生世世彻底", "放开成全永远", "的依赖是", "乱世英雄或", "凡间俗梦爱")}
_6~_7 _71 2 13 |不离爱誓把这
~3~2 2~1 1~_7 _7~_6 |感动留
_6- 0 0 |住
`;

// The first riff overlaps the held vocal ending on the score.
// Keep the sung note, then join the instrumental part from bar two.
const interlude = `
${answer}
${riff}
${run}
${firstEnding}
${riff}
${answer}
${riff}
${climb}
`;
const turnaround = `
7. 6:2 ~6. A:2
7. A:2 B AC
C B A 7
6 0 0 0
3 0 0 0
`;

// Take D.S. once on the return, using the second line of lyrics at the sign.
const reprise = second;

export default {
  title: "生生世世爱", key: "E", tonic: 4, meter: 4, bpm: 180, assumed: true,
  music: `
!03 A7
${intro}
${firstEnding}
${intro}
CDC BC C-
~C---
3 0 3 0
${verse}
${first}
${interlude}
${turnaround}
${verse}
${second}
${reprise}
${interlude}
*7 *7~6 *~6. _6:2 |爱
_6~_7 _71 2 13 |不离爱誓把这
~3~2 2~1 1~_7 _7~_6 |感动留
_6--- |住
`,
};
