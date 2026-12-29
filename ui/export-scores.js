import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { SCORES } from "./src/scores.js";
import { scoreSvg } from "./src/scoreSvg.js";

const [directory = "dist/scores", ...titles] = process.argv.slice(2);
const songs = titles.length ? titles.map(title => {
  const song = SCORES.find(s => s.title === title);
  if (!song) throw new Error("曲库中没有《" + title + "》");
  return song;
}) : SCORES;
await mkdir(directory, { recursive: true });
for (const song of songs) {
  await writeFile(join(directory, song.title + ".svg"), scoreSvg(song));
}
console.log("已生成 " + songs.length + " 张简谱图，保存至 " + directory);
