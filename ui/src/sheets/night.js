const verse = `
3 01:31 |手那
2 01:31 |天我
22~3 03~21 |看着你走
1- |远
02 234 |所有承诺
~42~3 213 |化成了句
~3:1 3:7 |点
0 0_5:31 |独
3 01:31 |自守
2- |在
03 312 |空荡的房
~2:1 1:7 |间
02 234 |爱与痛在
~42~3 212 |我心里纠
~2:1 1:7 |缠
0 123:t |我们的
5 05 |爱走
4 413:121 |到了今天
~3~2:11 ~3. |
0 223 |是不是
4 01:31 |我太
6A 7 |自私了
036:121 ~5 |一点
~5 0 |
0 6A |如果
A 0B:31 |爱可
7:2 ~6 6~5:11 |以重
5- |来
043 45:13 |我会为你
6A:31 ~A6:31 |放弃一
`;

// The small upper line supplies the second-pass variation.
const refrain = (pickup, rhythm, lead = "~B") => `
${lead} ABA |想你的
C- |夜
${pickup} ACA:121 |多希望
BB B7~6:121 |你能在我
6~55:112 0335 |身边不知道
6BA 03:31 |你心里还
A7 ${rhythm} |能否为我
6~35 ~5 |改变
D ABA:121 |WO想你的
C~F:31 ~F |夜
~F FGH |求你让
GH GEE |我再爱你一
~EB~C:112 0C:13 |遍让
B~A~6:qh2 06:31 |爱再
`;

const ending = `
A7:31 ~7 |回到
6~7:11 A. |原点
~A- |
`;

export default {
  title: "想你的夜", key: "E", tonic: -8, meter: 2, bpm: 68, assumed: true,
  music: `
!0_5:31 |分
${verse}
B~A~B B |切YE
${refrain("0", "067:112")}
${ending}
5A:31 ~A7
5 6
EDCA 5431
_5-
2-
!~2
!0_5:31 |分

${verse}
B~A~B ~BB~C~D~C:111hh |切YE
${refrain("0", "67:13")}
A7 06~7:121 |回到原
A- |点
${refrain("~C", "67:13", "~A")}
${ending}

6~5:13 03~2:121 |WO WO
3- |WO
E- |HO
~E- |
EA D
E 034
5432 3456
51 _6_6
3-
34 3
`,
};
