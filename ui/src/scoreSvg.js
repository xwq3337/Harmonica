import { displayedOctave, keyName, meterLabel, NUMERALS } from "./scores.js";

const escapeXml = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const pitch = n => n.spoken ? "×" : n.key === null ? "0" : NUMERALS[n.key];
const sign = n => n.accidental > 0 ? "♯" : n.accidental < 0 ? "♭" : "";
const margin = 64;
const width = 1200;
const space = width - 2 * margin;
const paper = '<rect width="100%" height="100%" fill="white"/>';

// The overlay supplies translucent paper. Keep the downloaded SVG opaque.
export function overlaySvg(svg) {
  return svg.replace(paper, "");
}

// Restore grace notes to their written size and duration. Playback borrows time
// from the main note, which should still carry the syllable in print.
function measures(song) {
  const bars = [];
  let bar, previous, beat = 0;
  for (let i = 0; i < song.notes.length; i++) {
    const first = song.notes[i];
    const grace = [];
    while (song.notes[i]?.grace) grace.push(song.notes[i++]);
    const note = song.notes[i];
    const changes = [];
    if (previous && previous.tonic !== note.tonic && note.tonic != null) changes.push(keyName(note.tonic, song));
    if (previous && (previous.meter !== note.meter || previous.denominator !== note.denominator)) {
      changes.push(meterLabel(note));
    }
    if (previous && previous.bpm !== note.bpm) changes.push("♩=" + note.bpm);
    previous = note;
    if (!bar || first.startsBar || (!song.meter && beat >= 4)) {
      bar = { items: [], size: 24, number: bars.length + 1 };
      bars.push(bar);
      beat = 0;
    }
    const beats = note.writtenBeats ?? note.beats;
    const lyric = first.extend ? "" : first.lyric;
    const prefix = changes.join("  ");
    const lead = grace.length * 24 + (prefix ? prefix.length * 12 + 12 : 0);
    const size = Math.max(44, (lyric?.length ?? 0) * 14 + 12, 38 + 14 * Math.min(beats, 1))
      + 36 * Math.min(4, Math.max(0, Math.floor(beats) - 1));
    bar.items.push({ note, grace, beat, beats, lyric, prefix, lead, size, join: first.continuation || first.tied });
    bar.size += size + lead;
    beat += beats;
  }
  return bars;
}

export function scoreSvg(song) {
  const rows = [];
  for (const bar of measures(song)) {
    let row = rows.at(-1);
    if (!row || row.size + bar.size > space) {
      row = { bars: [], size: 0 };
      rows.push(row);
    }
    row.bars.push(bar);
    row.size += bar.size;
  }
  const height = 218 + rows.length * 142;
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="' + height + '" viewBox="0 0 1200 ' + height + '">',
    '<title>' + escapeXml(song.title) + '</title>' + paper,
    '<g fill="#14243b" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif" text-anchor="middle">',
  ];
  function text(x, y, value, size = 20, weight = 400, color = "#14243b", anchor = "middle") {
    svg.push('<text x="' + x + '" y="' + y + '" font-size="' + size + '" font-weight="' + weight +
      '" fill="' + color + '" text-anchor="' + anchor + '">' + escapeXml(value) + '</text>');
  }
  function path(d, weight = 1.6, color = "#14243b") {
    svg.push('<path fill="none" stroke="' + color + '" stroke-width="' + weight + '" d="' + d + '"/>');
  }
  const line = (x,y,a,b,w,c) => path("M"+x+" "+y+"L"+a+" "+b,w,c);
  const blue = "#426381";
  text(600, 76, song.title, 42, 700);
  text(margin, 128, (song.notation ?? keyName(song.notes[0]?.tonic ?? 0)) + "　" + meterLabel(song), 23, 600, blue, "start");
  text(width-margin, 128, (song.assumed ? "练习速度  " : "") + "♩ = " + song.bpm, 22, 500, blue, "end");
  line(margin, 150, width-margin, 150, 2, "#d4dfe8");

  function digit(note, x, y, small = false) {
    const scale = small ? 0.56 : 1;
    text(x, y, pitch(note), 32*scale, 600);
    if (sign(note)) text(x-15*scale, y-12*scale, sign(note), 20*scale);
    const octave = displayedOctave(note);
    for (let i=0; i<Math.abs(octave); i++) {
      const dy = octave > 0 ? -33-i*7 : 24+i*7;
      svg.push('<circle cx="'+x+'" cy="'+(y+dy*scale)+'" r="'+(2.6*scale)+'"/>');
    }
  }
  let last;
  rows.forEach((row, index) => {
    const y = 236 + index*142;
    const scale = Math.min(1.6, space / row.size);
    let left = margin;
    text(32, y-5, row.bars[0].number, 15, 500, blue);
    for (const bar of row.bars) {
      let cursor = left + 12*scale;
      for (const item of bar.items) {
        const { note, beats, grace, lyric, prefix, lead, size, beat } = item;
        if (prefix) text(cursor, y-5, prefix, 17, 500, blue, "start");
        cursor += lead*scale;
        const dashes = Math.min(4, Math.max(0, Math.floor(beats)-1));
        const step = size*scale / (dashes+1);
        const x = cursor + step/2;
        grace.forEach((n,j) => {
          const gx = cursor - (grace.length-j-0.5)*24*scale;
          digit(n,gx,y-14,true);
          line(gx-6,y-11,gx+6,y-11);
        });
        digit(note,x,y);
        if (lyric) text(x,y+61,lyric,22);
        for (let j=1; j<=dashes; j++) line(x+j*step-9,y-11,x+j*step+9,y-11,3);
        const triplet = Math.abs(beats-1/3) < 1e-7;
        if (triplet && Math.abs(beat-Math.round(beat)) < 1e-7) text(x,y-65,"3",16,600,blue);
        const dotted = [0.1875,0.375,0.75,1.5].includes(beats);
        if (dotted) text(x+15,y-2,"·",30,700);
        if (beats > 5 || (beats > 1 && !dotted && !Number.isInteger(beats))) text(x,y+25,beats+"拍",14,400,blue);
        const beams = triplet ? 1 : Math.max(0, Math.round(-Math.log2(dotted ? beats/1.5 : beats)));
        // In 6/8 each beam group spans three eighths.
        const group = note.meter === 6 && note.denominator === 8 ? 1.5 : 1;
        const startsGroup = Math.abs(beat / group - Math.round(beat / group)) < 1e-7;
        for (let k=0; k<beams; k++) {
          const connect = last?.bar === bar && last.beams > k && !startsGroup;
          line(connect ? last.x : x-11,y+6+k*5,x+11,y+6+k*5,2);
        }
        if (item.join && last) {
          const arc = (a,b,h) => path("M"+a+" "+(h-44)+" Q"+((a+b)/2)+" "+(h-66)+" "+b+" "+(h-44));
          if (last.y === y) arc(last.x,x,y);
          else {
            arc(last.x,width-margin,last.y);
            arc(margin,x,y);
          }
        }
        last = { x,y,bar,beams };
        cursor += size*scale;
      }
      left += bar.size*scale;
      line(left,y-32,left,y+14);
    }
    if (index === rows.length-1) line(left+6,y-32,left+6,y+14,4);
  });
  svg.push("</g></svg>");
  return svg.join("\n");
}
