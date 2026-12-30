// 钢琴右手改为单音，简谱整体下移一个八度，使第 35 小节的最高音落在双高音区。
const theme = `
35 32 32 3
32 _61 232:112 ~2
21 _61 23 52
36 5_6 21 ~1
21 _61 23 532
356 553 3-
223 21 556 2
`;

// 第 1–12 小节，段末为反复记号的返回点。
const opening = `
CE CB CB C
CB 6A CB ~B
BA 6A BC ECB:112
CF E6 BA ~A
${theme}
_6_63 3 2 (2)3
`;

const chorusStart = `
A5 56 06 53
35 5- 35
6A BA 53 253
~33 BCA5 #6A51 35
A5 56 0A BA
`;

// 第 13–37 小节，间奏保留连续十六分音符声部。
const middle = `
${theme}
_63 232 1-
~1- 3 5
${chorusStart}
53 5A 6. 3:2
23 5(B)C B. A:2
A-- 0
C5E5 C5B5 C5B5 C5AB
C4B4 64A4 C4B4 B6B4
B6A4 64A6 B6C6 E6B6
C5F5 E464 B5A5 A35A
B6A4 64A6 B6C6 E6B6
C5EF E5EC CEIG GEEC
B4B6 B4A4 E6F6 B46A
62C5 B4CB 3 _3_5
`;

// 第 38–44 小节。
const refrain = `
${chorusStart}
(3)53 5A 6. 3:2
23 5C B. A:2
`;

export default {
  title: "北京欢迎你", key: "D", tonic: 2, meter: 4, bpm: 80,
  music: [
    opening, middle,
    refrain, "A-- 35", // 第 45 小节后反复到第 38 小节。
    refrain, "A-- 0",  // 第 46 小节后 D.S. 回到第 13 小节。
    middle, refrain, "(_1_3_5)1---", // To Coda，末小节琶音。
  ].join("\n"),
};
