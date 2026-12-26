import test from "node:test";
import assert from "node:assert/strict";
import { SCORES, displayedOctave, NUMERALS } from "../src/scores.js";

// Independent check against the number rows, including upper and double-upper 1.
const numbers = {
  红尘客栈: ["56356312", "3215235251", "1235632", "212353", "2232161", "2362312", "3215235233", "161232", "161235321"],
  我不难过: ["15212171577", "5656566344444654", "44654123555231", "236112361123612121"],
  后来: ["321112343", "4212", "771", "667112377", "17665434571", "43444321721"],
  发如雪: ["523323565", "523323565", "1236535", "1236535", "56165353", "56165353", "1231632", "16321161221"],
  遇见: ["5352321", "176717123", "5352321", "176717121"],
  兰亭序: ["5612", "3563", "121321", "221321", "1235", "6132", "321653", "165321"],
  传奇: ["1115154321", "135656565353", "1115154321", "135656565355"],
  花海: ["12355", "12355", "32123", "32121", "12371", "12351", "176565", "117671"],
};

for (const [title, expected] of Object.entries(numbers)) {
  test(title + "：逐句核对简谱和键位", () => {
    const song = SCORES.find((item) => item.title === title);
    const phrases = [];
    for (const event of song.notes) {
      if (event.startsBar) phrases.push("");
      phrases[phrases.length - 1] += NUMERALS[event.key];
      assert.ok(event.octave === 0 || event.octave === 1);
    }
    assert.deepEqual(phrases, expected);
    assert.equal(song.notes.filter((n) => n.extend).length, {
      传奇: 1, 花海: 1, 红尘客栈: 2, 后来: 3,
    }[title] ?? 0);
    assert.equal(song.notes.filter((n) => displayedOctave(n) === 2).length,
      title === "发如雪" ? 2 : title === "花海" ? 5 : 0);
  });
}


test("歌唱祖国按上方 F 调简谱转录，保留前奏、附点、跨小节长音和休止", () => {
  const song = SCORES.find(({ title }) => title === "歌唱祖国");
  assert.equal(song.tonic, 5);
  const intro = song.notes.filter(note => note.lyricless);
  assert.equal(intro.map(({key}) => NUMERALS[key]).join(""), "5555555554321");
  assert.equal(song.notes[intro.length].octave, -1);
  assert.deepEqual(song.notes.slice(intro.length, intro.length + 2).map(note => note.beats), [0.75, 0.25]);
  assert.equal(song.notes.filter(note => note.beats === 3).length, 2);
  assert.equal(song.notes.at(-2).beats, 3.5);
  assert.equal(song.notes.at(-1).key, null);
});
