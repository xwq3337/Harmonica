import test from "node:test";
import assert from "node:assert/strict";
import { scoreChannel, songId } from "../src/scoreChannel.js";

test("主窗口与多个乐谱窗口双向选曲，录制曲目按 ID 区分", { timeout: 3000 }, async t => {
  const name = crypto.randomUUID();
  const takes = [{ id: "a", title: "录制" }, { id: "b", title: "录制" }];
  const ready = Promise.withResolvers();
  const fromPlayer = Promise.withResolvers();
  const fromPreview = Promise.withResolvers();
  const otherPreview = Promise.withResolvers();
  const playerTonic = Promise.withResolvers();
  const previewTonic = Promise.withResolvers();
  const player = scoreChannel(name, {
    request: () => player.publish(1, takes, 2),
    select: fromPreview.resolve,
    transpose: playerTonic.resolve,
  });
  const first = scoreChannel(name, { library: ready.resolve, select: fromPlayer.resolve });
  const second = scoreChannel(name, {
    select: id => { if (id !== "原曲") otherPreview.resolve(id); },
    transpose: previewTonic.resolve,
  });
  t.after(() => [player, first, second].forEach(channel => channel.close()));

  const snapshot = await ready.promise;
  assert.equal(snapshot.index, 1);
  assert.equal(snapshot.targetTonic, 2);
  assert.deepEqual(snapshot.takes, takes);
  first.transpose(0);
  assert.equal(await playerTonic.promise, 0);
  assert.equal(await previewTonic.promise, 0);
  player.select({ title: "原曲" });
  assert.equal(await fromPlayer.promise, "原曲");
  first.select(takes[1]);
  assert.equal(await fromPreview.promise, "b");
  assert.equal(await otherPreview.promise, "b");
  assert.notEqual(songId(takes[0]), songId(takes[1]));
});
