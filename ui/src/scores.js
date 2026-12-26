export const KEY_CODES = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Period"];
export const KEY_LABELS = ["Z", "X", "C", "V", "B", "N", "M", "."];
export const NUMERALS = ["1", "2", "3", "4", "5", "6", "7", "1"];

function note(key, beats = 1, { accidental = 0, octave = 0, extend = false } = {}) {
  return { key, beats, accidental, octave, extend };
}

function rest(beats = 1) {
  return note(null, beats);
}

export function score(title, bpm, lyrics, bars) {
  const syllables = Array.from(lyrics ?? "");
  const notes = bars.flatMap((bar) => bar.map((event, index) => ({
    ...event,
    startsBar: index === 0,
  })));
  let cursor = 0;
  let previous = null;
  for (const note of notes) {
    const hasLyric = lyrics !== null && note.key !== null && !note.lyricless;
    if (note.extend && (!previous || !hasLyric)) {
      throw new Error(title + "的延音必须紧接有歌词的音符");
    }
    if (!hasLyric) {
      note.lyric = "";
      note.lyricIndex = null;
      previous = null;
      continue;
    }
    if (!note.extend) cursor += 1;
    note.lyricIndex = cursor - 1;
    note.lyric = syllables[note.lyricIndex];
    previous = note;
  }
  if (cursor !== syllables.length) throw new Error(title + "的歌词与音符数量不匹配");
  return {
    title,
    bpm,
    notes,
  };
}

// One row per phrase in the supplied pictures. Red runs use the upper register.
// The sheets omit timing, so each printed note receives one equal practice beat.
function excerpt(title, rows) {
  const bars = rows.map(([words, keys, extraNotes = 0]) => {
    const events = keys.split(" ").flatMap((run) => {
      const octave = Number(run.startsWith("^"));
      return Array.from(run.slice(octave), (label) => {
        // The pictures use comma for the app's eighth key.
        const key = KEY_LABELS.indexOf(label === "," ? "." : label);
        if (key < 0) throw new Error(title + "的键位无效：" + label);
        return { ...note(key, 1, { octave }), lyricless: words === null };
      });
    });
    if (words !== null && Array.from(words).length + extraNotes !== events.length) {
      throw new Error(title + "的歌词与键位不匹配：" + words);
    }
    // Keep notes where an unspecified extra note is provisionally assigned to the last word.
    for (let index = 1; index <= extraNotes; index++) events.at(-index).extend = true;
    return events;
  });
  const lyrics = rows.map(([words]) => words).join("");
  return {
    ...score(title, 96, lyrics, bars),
    excerpt: true,
    equalBeats: true,
    provisionalEndings: rows.filter(([, , extraNotes]) => extraNotes).length,
  };
}

// A compact transcription of the upper staff in the supplied 2/4 score.
function anthem() {
  const notes = (bar, lyricless = false) => bar.split(" ").map((token) => {
    const [, digit, register, duration, extend] = /^(\d)([+-])?(?::([\d.]+))?(~)?$/.exec(token);
    const degree = Number(digit);
    const key = degree === 0 ? null : degree === 1 && register === "+" ? 7 : degree - 1;
    const octave = register === "-" ? -1 : register === "+" && key !== 7 ? 1 : 0;
    return { ...note(key, Number(duration ?? 1), { octave, extend: Boolean(extend) }), lyricless };
  });
  const intro = [
    "5:0.25 5:0.25",
    "5:1.5 5:0.25 5:0.25",
    "5:1.5 5:0.25 5:0.25",
    "5:0.5 4:0.5 3:0.5 2:0.5",
    "1",
  ];
  const verse = [
    "5-:0.75 5-:0.25", "1 5-", "3 1", "5:1.5 6:0.5~",
    "5 5:0.75 5:0.25", "1+ 1+", "6:0.75 5:0.25 4:0.5 6:0.5~", "5:3",
    "5:0.75 5:0.25", "6 6", "2 2:0.75 2:0.25", "5:1.5 4:0.5~",
    "3 5-:0.75 5-:0.25", "5 5:0.5 6:0.5~", "5:0.5 4:0.5 3:0.5 2:0.5~", "1:3",
    "5:0.75 5:0.25", "1+ 1+", "6 6:0.75 5:0.25", "4:1.5 5:0.5~",
    "6 2:0.75 2:0.25", "5 5:0.5 6:0.5~", "5:0.5 4:0.5 3:0.5 2:0.5~", "1:3.5 0:0.5",
  ];
  const lyrics = "五星红旗迎风飘扬胜利歌声多么响亮" +
    "歌唱我们亲爱的祖国从今走向繁荣富强".repeat(2);
  return {
    ...score("歌唱祖国", 108, lyrics, [
      ...intro.map((bar) => notes(bar, true)), ...verse.map((bar) => notes(bar)),
    ]),
    tonic: 5,
    notation: "1=F · 2/4 · 图中第一段",
    excerpt: true,
  };
}

export const SCORES = [
  excerpt("发如雪", [
    ["你发如雪凄美了离别", "B ^XCCXCBNB"],
    ["你发如雪纷飞了眼泪", "B ^XCCXCBNB"],
    ["我焚香感动了谁", "^ZXCNBCB"],
    ["我等待苍老了谁", "^ZXCNBCB"],
    ["邀明月让回忆皎洁", "^BN,NBCBC"],
    ["红尘醉微醺的岁月", "^BN,NBCBC"],
    ["爱在月光下完美", "^ZXCZ N ^CX"],
    ["我用无悔刻永世爱你的碑", "^Z N ^CXZZ N ^ZXXZ"],
  ]),
  excerpt("遇见", [
    ["听见冬天的离开", "^BCBXCXZ"],
    ["我在某年某月醒过来", ",MNM,M ^ZXC"],
    ["我想我等我期待", "^BCBXCXZ"],
    ["未来却不能因此安排", ",MNM,M, ^XZ"],
  ]),
  excerpt("兰亭序", [
    ["无关风月", "BN ^ZX"],
    ["情字何解", "^CBNC"],
    ["我题序等你回", "^ZXZCXZ"],
    ["怎落笔都不对", "^XXZCXZ"],
    ["悬笔一绝", "^ZXCB"],
    ["而我独缺", "N ^ZCX"],
    ["那岸边浪千叠", "^CXZ NB ^C"],
    ["你一生的了解", "^Z NB ^CXZ"],
  ]),
  excerpt("传奇", [
    ["宁愿相信我们前世有约", "^ZZZ B ^ZBVCXZ"],
    ["今生的爱情故事不会再改变", "^ZCBNBNBNBCBC"],
    ["宁愿用这一生等你发现", "^ZZZ B ^ZBVCXZ"],
    ["我一直在你身边从未走远", "^ZCBNBNBNBCBB", 1],
  ]),
  excerpt("花海", [
    ["不要你离开", "^ZXCBB"],
    ["原谅说太快", "^ZXCBB"],
    ["距离隔不开", "^CXZXC"],
    ["爱成了阻碍", "^CXZXZ"],
    ["思念变成海", "^ZXCM,"],
    ["情歌被打败", "^ZXCBZ"],
    ["在窗外进不来", "^,MNBNB"],
    ["爱已不存在", "^,, MNM ^,", 1],
  ]),
  excerpt("红尘客栈", [
    ["剑出鞘恩怨了谁笑", "BN ^C BN ^CZX"],
    ["我只求今朝拥你入怀抱", "^CXZ B ^X CB ^X B ^Z"],
    ["红尘客栈风似刀", "^ZXCBNCX"],
    ["骤雨落宿命敲", "^XZXCBC"],
    ["任武林风骚", "^XXCXZ N ^Z", 2],
    ["我却只为你折腰", "^XC N ^XCZX"],
    ["过荒村野桥寻世外古道", "^CXZ B ^X CB ^XCC"],
    ["远离人间尘嚣", "^Z N ^ZXCX"],
    ["柳絮飘执子之手逍遥", "^Z N ^ZXCBCXZ"],
  ]),
  excerpt("我不难过", [
    [null, "^ZBXZXZ M ^ZB MM"],
    [null, "^BNBNB N ^NCVVVVV N ^BV"],
    [null, "^VV N ^BVZXCBBBXCZ"],
    [null, "^XC N ^ZZXC N ^ZZXC N ^ZXZXZ"],
  ]),
  anthem(),
  excerpt("后来", [
    ["后来我总算学会了", "^CXZZZXCVC", 1],
    ["如何去爱", "^VXZX"],
    ["可惜你", "MM,"],
    ["早已远去消失在人海", "NNM ^ZZXC MM"],
    ["后来终于在眼泪中明白", ",MN ^NBVCVB M,", 1],
    ["有些人一旦错过就不在", "^VCVVVCX ,M ^XZ", 1],
  ]),
  score("月潮", 88, "月落江心潮声近一叶轻舟入梦来", [
    [note(0), note(2), note(4), note(5)],
    [note(4), note(2), note(1, 2)],
    [note(2, 0.5), note(3, 0.5), note(4), rest(), note(7)],
    [note(5), note(4), note(0, 2)],
  ]),
  score("风过苇洲", 104, "风吹芦苇白水面微凉归舟远晚霞满窗", [
    [note(5, 0.5, { octave: -1 }), note(6, 0.5, { octave: -1 }), note(0), note(1), note(4)],
    [note(3), note(2, 0.5), note(1, 0.5), note(2, 2)],
    [note(4), note(5), note(2), rest()],
    [note(1, 0.5), note(2, 0.5), note(1), note(0, 2)],
  ]),
  score("薄暮星火", 76, "暮色渐深星火明沿着小路到天晴", [
    [note(2), note(3, 0.5), note(3, 0.5, { accidental: 1 }), note(4, 2)],
    [note(7), note(6), note(5, 1.5), rest(0.5)],
    [note(4), note(3, 0.5, { accidental: 1 }), note(3, 0.5), note(2), note(1, 1, { extend: true })],
    [note(2, 0.5), note(1, 0.5), note(0, 3)],
  ]),
];

export function displayedOctave({ key, octave }) {
  return octave + Number(key === 7);
}
