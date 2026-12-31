import snow from "./sheets/snow.js";
import meet from "./sheets/meet.js";
import orchid from "./sheets/orchid.js";
import legend from "./sheets/legend.js";
import sea from "./sheets/sea.js";
import inn from "./sheets/inn.js";
import sad from "./sheets/sad.js";
import anthem from "./sheets/anthem.js";
import later from "./sheets/later.js";
import march from "./sheets/march.js";
import moon from "./sheets/moon.js";
import wrong from "./sheets/wrong.js";
import world from "./sheets/world.js";
import night from "./sheets/night.js";
import leaves from "./sheets/leaves.js";
import lalaland from "./sheets/lalaland.js";
import lifetime from "./sheets/lifetime.js";
import springFestival from "./sheets/springFestival.js";
import regret from "./sheets/regret.js";
import lawrence from "./sheets/lawrence.js";
import love from "./sheets/love.js";
import tears from "./sheets/tears.js";
import farewell from "./sheets/farewell.js";
import susan from "./sheets/susan.js";
import choice from "./sheets/choice.js";
import unknown from "./sheets/unknown.js";
import sunMoon from "./sheets/sunMoon.js";
import marryMe from "./sheets/marryMe.js";
import rain from "./sheets/rain.js";
import porcelain from "./sheets/porcelain.js";
import liuyang from "./sheets/liuyang.js";
import redBean from "./sheets/redBean.js";
import liangLiang from "./sheets/liangLiang.js";
import deskmate from "./sheets/deskmate.js";
import news from "./sheets/news.js";
import beijing from "./sheets/beijing.js";
import appearAndLeave from "./sheets/appearAndLeave.js";
import millennium from "./sheets/millennium.js";
import fortune from "./sheets/fortune.js";
import becauseOfYou from "./sheets/becauseOfYou.js";
import whatIMiss from "./sheets/whatIMiss.js";
import mindReading from "./sheets/mindReading.js";
import bigFish from "./sheets/bigFish.js";
import melody from "./sheets/melody.js";

export const KEY_CODES = ["KeyZ", "KeyX", "KeyC", "KeyV", "KeyB", "KeyN", "KeyM", "Comma"];
export const KEY_LABELS = ["Z", "X", "C", "V", "B", "N", "M", ","];
export const NUMERALS = ["1", "2", "3", "4", "5", "6", "7", "1"];

export function keyName(tonic, song) {
  if (song?.keySpellings?.[tonic]) return "1=" + song.keySpellings[tonic];
  return "1=" + ["C", "♭D", "D", "♭E", "E", "F", "♯F", "G", "♭A", "A", "♭B", "B"][(tonic + 120) % 12];
}

export function meterLabel({ meter = 4, denominator = 4 }) {
  return meter + "/" + denominator;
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
    const hasLyric = lyrics !== null && (note.key !== null || note.spoken) && !note.lyricless;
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

export function displayedOctave({ key, octave }) {
  return octave + Number(key === 7);
}


// A–G are the upper octave's 1–7, H–N are double-high 1–7, _ lowers a digit.
// Each group is one beat, subdivided as 4, 2+2, 2+1+1 or 1+1+1+1
// sixteenths. :31 is dotted, :t is a triplet, h is a 32nd, q a dotted 16th.
// - adds a beat, . adds half.
// ~ continues a syllable (same pitch = tie). + repeats the attack on the same syllable.
// ! marks a partial measure.
// (23)1 plays two grace notes within the written duration of 1.
// A line without | is instrumental. * marks an instrumental group in a vocal bar.
// @ changes the tonic in semitones from C4.
function group(text, lyricless, tonic) {
  const [symbols, rhythm] = text.split(":");
  const pitches = symbols.replace(/[-.]+$/, "");
  const tokens = pitches.match(/(?:\+|~?(?:\((?:[#b]?_?[1-7A-N])+\))?)[#b]?_?[0-7A-NX]/g);
  if (!tokens || tokens.join("") !== pitches) throw new Error("无效简谱 " + text);
  const units = rhythm === "t" ? [4/3, 4/3, 4/3] :
    Array.from(rhythm ?? ["", "4", "22", "211", "1111"][tokens.length] ?? "",
      n => n === "h" ? 0.5 : n === "q" ? 1.5 : Number(n));
  if (units.length !== tokens.length || units.some(n => !(n > 0))) throw new Error("时值错误 " + text);
  function event(token, beats, continuation) {
    const symbol = token.at(-1);
    if (symbol === "X") return { key: null, octave: 0, accidental: 0, beats, tonic, lyricless, spoken: true };
    const high = "ABCDEFGHIJKLMN".indexOf(symbol);
    const degree = high < 0 ? Number(symbol) : high % 7 + 1;
    const key = degree === 0 ? null : high >= 0 && degree === 1 ? 7 : degree - 1;
    const octave = token.includes("_") ? -1 : Math.max(0, Math.ceil(high / 7));
    return {
      key, octave, tonic, lyricless, beats,
      accidental: Number(token.includes("#")) - Number(token.includes("b")),
      extend: !lyricless && (continuation || token.startsWith("+")),
      continuation,
    };
  }
  return tokens.flatMap((token, i) => {
    const extra = i === tokens.length - 1 ? symbols.slice(pitches.length) : "";
    const beats = units[i] / 4 + extra.length - Number(extra.endsWith(".")) / 2;
    const continuation = token.startsWith("~");
    const close = token.indexOf(")");
    if (close < 0) return event(token, beats, continuation);
    const main = token.slice(close + 1);
    if (main === "0") throw new Error("休止符不能带倚音 " + text);
    const grace = token.slice(0, close).match(/[#b]?_?[1-7A-N]/g);
    const duration = Math.min(1 / 8, beats / (2 * grace.length));
    return [
      ...grace.map((pitch, j) => ({ ...event(pitch, duration, continuation || j > 0), grace: true })),
      { ...event(main, beats - duration * grace.length, true), writtenBeats: beats },
    ];
  });
}

export function readSheet({ title, bpm, tonic, key, keySpellings, meter = 4, denominator = 4, music, assumed = false, excerpt = false, referenceLyrics }) {
  let shift = tonic;
  let numerator = meter;
  let unit = denominator;
  let tempo = bpm;
  const bars = [];
  const words = [];
  for (const raw of music.trim().split(/\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const change = line.match(/^([1-9])\/([48])(?:=([1-9]\d*))?$/);
    if (change) {
      numerator = Number(change[1]);
      unit = Number(change[2]);
      if (change[3]) tempo = Number(change[3]);
      continue;
    }
    if (line.startsWith("@")) {
      shift = Number(line.slice(1));
      continue;
    }
    const [notes, lyrics] = line.split("|").map(part => part.trim());
    const partial = notes.startsWith("!");
    const events = notes.replace(/^!/, "").trim().split(/\s+/)
      .flatMap(token => token.startsWith("*")
        ? group(token.slice(1), true, shift)
        : group(token, lyrics === undefined, shift));
    const length = events.reduce((sum, n) => sum + n.beats, 0);
    const syllables = events.filter(n => (n.key !== null || n.spoken) && !n.extend && !n.lyricless).length;
    const lineWords = lyrics?.match(/[A-Za-z]+|\S/gu) ?? [];
    // Playback and tempo always use quarter notes, so a 6/8 bar spans three units.
    if ((!partial && Math.abs(length - numerator * 4 / unit) > 1e-8) || syllables !== lineWords.length) {
      throw new Error(title + " 第" + (bars.length + 1) + "小节 " + line + "（" + length + "拍，" + syllables + "字）");
    }
    for (const event of events) {
      event.bpm = tempo;
      event.meter = numerator;
      event.denominator = unit;
    }
    words.push(...lineWords);
    bars.push(events);
  }
  const song = score(title, bpm, words, bars);
  let previous;
  for (const note of song.notes) {
    note.tied = note.continuation && previous?.key === note.key && previous.octave === note.octave &&
      previous.accidental === note.accidental && previous.tonic === note.tonic;
    previous = note;
  }
  return { ...song, tonic, keySpellings, meter, denominator, assumed, excerpt, referenceLyrics, notation: "1=" + key };
}

export const SCORES = [
  snow, meet, orchid, legend, sea, inn, sad, anthem, later,
  march, moon, wrong, world, night, leaves, lalaland,
  lifetime, springFestival, regret, lawrence, love, tears, farewell,
  susan, choice, unknown, sunMoon, marryMe, rain, porcelain, liuyang, redBean,
  liangLiang, deskmate, news, beijing, appearAndLeave, millennium, fortune, becauseOfYou, whatIMiss,
  mindReading, bigFish, melody,
].map(readSheet);
