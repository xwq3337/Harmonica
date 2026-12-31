import { keyName } from "./scores.js";
import { relativePitch, scoreTonic, spellPitch } from "./tuning.js";

export function isOriginalKey(song, targetTonic) {
  return targetTonic == null || (scoreTonic(song, -1) - targetTonic) % 12 === 0;
}

// Rewrite the fingering against a fixed tonic, including mid-song key changes.
// Timing, ties, lyrics and original indices stay intact.
export function transposeScore(song, targetTonic) {
  if (!song || isOriginalKey(song, targetTonic)) return song;
  // Place the game key in the source tonic's octave. G to C is always
  // +7 semitones on the keys, whether the recording starts at G3 or G4.
  const original = scoreTonic(song, -1);
  const tonic = Math.floor(original / 12) * 12 + targetTonic;
  const notes = song.notes.map(note => {
    if (note.key === null) return { ...note, tonic };
    const pitch = (note.tonic ?? original) + relativePitch(note);
    return { ...note, ...spellPitch(pitch - tonic), tonic };
  });
  return { ...song, tonic, notation: keyName(tonic), notes };
}
