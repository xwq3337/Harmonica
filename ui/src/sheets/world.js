const verse = `
A AA B CE |世界有那么多
(B)C- 0 CB |人多幸
A 06 A6 A |运我有个我
6:2 ~5. 0 05 |们这
A A AB CE |悠长命运中的
F. ~E:2 E CB |晨昏常让
A 06 55 B |我望远方出
A--- |神
E. B:2 C CB |灰树叶飘转
A B~C E- |在池塘
F HF EC BA |看飞机轰的一声
6 E~C B CB |去远方光阴
A B~C E- |的长廊
AF FH C EC |脚步声叫嚷灯一
B. A:2 BC F~E |亮无人的空
E--- |荡
`;

const chorus = lines => `
C EH I J |${lines[0]}
AC HF E- |${lines[1]}
F EC B A |${lines[2]}
6A EC B- |${lines[3]}
C EH I J |${lines[4]}
AC HI (I)H- |${lines[5]}
0H FE CB A |${lines[6]}
6A EC B. A:2 |${lines[7]}
A--- |响
~A-- 5 |这
`;

export default {
  title: "这世界那么多人", key: "♭B", tonic: -2, bpm: 72,
  music: `
0 0 0 5
A AB CE A
F- E CB
A. 6:2 5 B
A---
!A-- 0:2
!5:2 |这

A AA B CE |世界有那么多
(B)C- 0 CB |人人群
A 06 A6 A |里敞着一扇
6:2 ~5. 0 05 |门我
A AA A~B CE |迷朦的眼睛里
F. ~E:2 E CB |长存初见
A 06 5 6~A |你蓝色清
A-- 05 |晨这

${verse}
${chorus(["晚风中闪过", "几帧从前啊", "飞驰中旋转", "已不见了吗", "远光中走来", "你一身晴朗", "身旁那么多人", "可世界不声不"])}
${verse}
${chorus(["笑声中浮过", "几张旧模样", "留在梦田里", "永远不散场", "暖透脸醒来", "好多话要讲", "世界那么多人", "可是它不声不"])}

A AA B CE |世界有那么个
C-- CB |人活在
A. 6:2 A6 A |我飞扬的青
6:2 ~5. 0 05 |春在
A AA AB CE |泪水里浸湿过的
F. ~E:2 E CB |长吻常让
A- 65 5B |我想啊想出
A--- |神
0 0 0 0
`,
};
