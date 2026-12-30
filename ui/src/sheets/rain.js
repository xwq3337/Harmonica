// 钢琴简谱上声部共 17 小节。谱面未标词，按乐句对齐第一段主歌和副歌。
const verse = `站在十字路的交点
该怎么走 我却只想回头
除了你给的伞 我再也没有
别的借口 去拥有你的什么`;

const chorus = `你能体谅我有雨天
偶尔胆怯你都了解
过去那些 大雨落下的瞬间
我突然发现
谁能体谅我的雨天
所以情愿回你身边
此刻脚步会慢一些
如此坚决 你却越来越远`;

export default {
  title: "雨天", key: "C", tonic: -12, meter: 4, bpm: 85, excerpt: true,
  music: `
0A AB CE DC |站在十字路的交
~C:2 A. 0 ABCA |点该怎么走
~A 0 05:31 6AD |我却只想
~DCC:121 ~C-- |回头
0A AB CC BA |除了你给的伞我
FCB ~BA:13 0 ABCA |再也没有别的借口
~AA:31 BCF ~FC B~A |去拥有你的什
B- 0A:31 BCE |么你能体谅
~EC BAC ~CA:31 BCF |我有雨天偶尔胆怯
~FC BAC ~CA:31 BCF |你都了解过去那些
~FA:31 BCE ~EC BA |大雨落下的瞬间
FE BAB ~BA:31 BCE |我突然发现谁能体谅
~EC BAC ~CA:31 BCH |我的雨天所以情愿
~HC BAC ~CA:31 BCF |回你身边此刻脚步
~FA:31 BCE ~EC BA |会慢一些如此坚
E. C:2 B55 6~A~B:t |决你却越来越
A--- |远
`,
  referenceLyrics: [
    verse,
    chorus,
    `牵手和分手来自同一双手
做回朋友 我却悔恨不懂挽留`,
    chorus,
    `是否太晚 路已走远
我的眼眶泪太满 走不回你身边`,
    `你能体谅我有雨天
偶尔胆怯你都了解
过去那些 大雨落下的瞬间
我突然发现
谁能体谅 我的雨天
此刻脚步会慢一些
如此坚决 你却越来越远`,
  ],
};
