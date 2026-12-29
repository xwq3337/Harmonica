// Piano score, page 1. Play the highest voice of each chord on the harmonica.
const opening = `
6 6 67:31 ~7A
7 7 7A:31 ~AB
C C CE:31 ~EC
A A AC:31 ~CA
`;

export default {
  title: "Lalaland", key: "C", tonic: 0, meter: 4, bpm: 130, excerpt: true,
  music: `
${opening}
${opening}
_4_6 11_4 0_4_6:112 11
_5_7 22_5 0_72:112 54
31 _6_63 031:112 _6_6
`,
};
