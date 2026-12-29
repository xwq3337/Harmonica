const opening = `
CB CF CB CB
CF CB CB CE
CB CB CE CB
`;
const firstPhrase = `
${opening}
BA BE BA BA
BE BA BA BE
BA 76 7C 76
`;

// Keep the ties across bars, including the first note of the next phrase.
const theme = `
BC B6 B-
~B BC BC EC
BC B6 A-
~A H GE C
BC B6 B-
~B BC BC EC
`;
const interlude = `
FE FE 0:2 F F:2
FE FE 0F ED
`;

export default {
  title: "圣诞快乐圣劳伦斯先生", key: "D", tonic: -10, meter: 4, bpm: 72,
  music: `
${firstPhrase}
${opening}
BA BG BA BA
BG BA BA BG
BA 7B AE BA
${firstPhrase}
${opening}
BA BG BA 7B
AG BA BA BG
BA 7B AE BA

${theme}
BC BA 6-
~6 ~6B C 6
${theme}
BC BA 6-
~6- CC C
${theme}
BC BA 6-
~6- 7 A

${interlude}
CB CB 0:2 C C:2
CB CB 0:2 C D:2
${interlude}
CB CF 0:2 C C:2
CB C#C ~#C ~#CC

${theme}
BC B6 6-
~6- 0:2 6 C:2
${theme}
BC BA 6. A:2
6. 5:2 5 CB
0 CB 0 FE
0H G E C
EF E CB C
76 7 67 AE
C- 0:2 F C:2
0:2 G C:2 G:2 H GH:11
GE C E:2 F E:2
F---

${theme}
BC BA F-
CB 6A BC EC
C- F-
C- B-
C- B-
E- C-
F- H-
G- E-
F ~FEF C E~F
~F F H F
I- J-
I- E-
H- G-
E- C-
EF ~F--
CB ~B--
BC BA 6 ~6A
6 ~65 5-
`,
};
