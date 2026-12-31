// 周深《大鱼》一颗加菲编配。第 9–31 小节反复，第二遍直接接第 37 小节。
const theme = `
CB CF CB CG
CB CH G E
CB CF CB CG
E---
`;

const verse = `
_61 12 23 3(5)6 |海浪无声将夜幕深
5. 3:2 2- |深淹没
_61 12 23 3 |漫过天空尽头的
_6 _5-- |角落
_61 12 23 3(5)6 |大鱼在梦境的缝隙
5. 3:2 2- |里游过
23 _6 23 _6_5 |凝望你沉睡的轮
_6-- _61 |廓看海
2. 1:2 _6 _61 |天一色听风
2. 1:2 3 35 |起雨落执子
6 65 32 1 |手吹散苍茫茫
23 ~3- _61 |烟波大鱼
2. 1:2 _6 _61 |的翅膀已经
2 1 (2)3- |太辽阔
23 _6 23 _6_5 |我松开时间的绳
`;

const chorus = second => `
_6-- 35 |索${second ? "看" : "怕"}你
A. 7:2 3 32 |飞远去${second ? "看" : "怕"}你
1 12 3 32 |离我而去${second ? "原来" : "更怕"}
1 6A 76 52 |${second ? "你生来就属于天" : "你永远停留在这"}
3-- 35 |${second ? "际" : "里"}每一
A. 7:2 3 32 |滴泪水都向
1 12 3- |你流淌去
23 _6 23 _6_5 |${second ? "倒流回最初的相" : "倒流进天空的海"}
`;

export default {
  title: "大鱼", key: "♭D", tonic: 1, bpm: 70,
  music: `
${theme}
CB CF CB CG
CB CH G E
BC 6 BC 65
6---
${verse}
${chorus(false)}
_6--- |底
${theme}
${verse}
${chorus(true)}
6--- |遇

6 7 A. B:2
E---
E-- B
6-- C
7- E-
C---
C---
2/4
*~C CE |啊啊
4/4
F-- E |啊啊
C-- CE |啊啊啊
F-- G |啊啊
H-- FJ |啊啊啊
I FJ I H |啊啊啊啊啊
G E C- |啊啊啊
BC 6 BC 6 |啊啊啊啊啊啊
56 ~6-- |啊啊

C6BC FCB6 C7BC FCB7
CABC HCBA CABC GCBA
C6BC FCB6 C7BC FCB7
CABC HCBA GCBA FCBA
C67A CA76 C67A BA76
A367 A763 6-
BC 6 BC 65
_6_3 _61 _7236 57AC
BFEG J--
`,
};
