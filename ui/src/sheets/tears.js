// 右手旋律。第 25–38 小节重复第 9–22 小节，灰色音符沿用前音。
const verse = `
BC 565:121 ~5 56C:t
B 0BA BA BC
EC BC 0 56
A 066 AC BA
BC 565:121 ~5 56C:t
B 0BA BC 6A
~A- BC E
C6:31 ~6 BC EC
E- BC EF
CA AE CA:31 ~AB
C- EF H
GC:31 ~C BC EC
E:2 F E:2 ~E 056
AC ~C 0:2 5 6:2
`;

export default {
  title: "眼泪成诗", key: "C", tonic: 0, bpm: 70,
  music: `
0 0 BC EC:31
6- 0 0
BC EC:31 5-
~5- BC EF:31
A- 0 07A
B- E-
C- 0 56
A 056 AC BA
${verse}
A- 0 56
A 056 AC BA
${verse}
A- 0 0
`,
};
