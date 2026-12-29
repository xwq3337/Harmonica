// The last three beats of the verse lead into the chorus pickup in the new key.
const verse = lines => `
@0
0 AA A7 65 |${lines[0]}
~5- 54 32 |${lines[1]}
1 AA A7 65 |${lines[2]}
~54 32 ~2- |${lines[3]}
0 AA A7 65 |${lines[4]}
~56 7A ~AB AC |${lines[5]}
~B--- |
CB AB~A ~6- |${lines[6]}
CB AA AB CB |${lines[7]}
!~B- *C |
`;

const chorus = `
!05 |我
AB CD ~DC ~C |从来没想过
AB CD ~DC ~C |我会这样做
AB CD ~DC ~C |从来没爱过
BA 6A ~A~B 05 |所以爱错我
AB CD ~DC ~C |从哪里起飞
BA CB ~BA ~A |从哪里降落
BA 6A BA 6A |多少不能原谅的错
CB AB ~B B~A |却不能重来
A--- |过
`;

export default {
  title: "爱错", key: "C → D → ♭E", tonic: 0, bpm: 76, assumed: true,
  music: `
_63 A3 45 A5
123 A5 _52 A75:112

${verse(["北风毫不留情", "把叶子吹", "落脆弱的她选择", "了逃脱", "叶子失去消息", "风才感觉寂寞", "整个冬天", "北风的痛没人能说"])}
@2
${chorus}

3_5 13 4 5
3_5 13 4 5

${verse(["翻开回忆角落", "完美的生", "活以为幸福都可", "以掌握", "仔细回味当初", "那个故事背后", "原来是我", "犯下从没承认的错"])}
@2
${chorus}

0 0BC FE CBB |在这少了你的世
~BA ~A- 0B~6~A |界oh
~A~B:13 0AB CBB ~BA |找不回那些感
~A6~5 ~4- 66 |觉其实
5 BA ~A 54 |我不想道别
~4--- |
!AA 5#A ~#A |那些过去

@3
${chorus}
${chorus}

B3 5B ~B3 5B
B4 b6D CB Ab6
5---
`,
};
