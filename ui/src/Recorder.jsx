import React, { useEffect, useState } from "react";
import { Keyboard, Music2, Play, Square, Trash2 } from "lucide-react";

function Timer({ started }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((performance.now() - started) / 1000)), 250);
    return () => clearInterval(timer);
  }, [started]);
  return <time>{String(Math.floor(seconds / 60)).padStart(2, "0")}:{String(seconds % 60).padStart(2, "0")}</time>;
}

export function Recorder({ player, openScore, windowError }) {
  const { activity, takes, record, stop, replayTake, removeTake, storageError } = player;
  const recording = activity.mode === "record";
  const busy = activity.mode !== "idle";
  const hint = busy ? activity.message : player.takeNotice || "按键保留多音与变调 · 曲谱按单声部整理";
  const [pending, setPending] = useState(null);

  return (
    <section className="panel recorder" aria-label="演奏录制">
      <div className="panel-header">
        <div className="score-actions">
          {busy ? (
            <button className="action stop-take" type="button" onClick={stop}>
              <Square aria-hidden="true" />{recording ? "停止并保存" : "停止回放"}
            </button>
          ) : (
            <>
              <button type="button" className="action" title="保留多键重叠、按住时长和变调" onClick={() => record("keys")}>
                <Keyboard aria-hidden="true" />录制按键
              </button>
              <button type="button" className="action" title="按每分钟 120 拍整理为单声部简谱" onClick={() => record("score")}>
                <Music2 aria-hidden="true" />录制曲谱
              </button>
            </>
          )}
        </div>
        {recording && <Timer started={activity.started} />}
        <span className="record-status" role="status">{windowError || storageError || hint}</span>
      </div>
      {takes.length > 0 && (
        <ul className="take-list" aria-label="本地录制">
          {takes.map((take) => (
            <li key={take.id}>
              <span>{take.title}</span>
              <span className="take-meta">{take.count} 音 · {(take.duration / 1000).toFixed(1)} 秒</span>
              {pending === take.id ? (
                <>
                  <button type="button" className="action" disabled={busy}
                    onClick={() => { removeTake(take); setPending(null); }}>确认删除</button>
                  <button type="button" className="action" onClick={() => setPending(null)}>取消</button>
                </>
              ) : (
                <>
                  {take.kind === "score" && <button type="button" className="action" disabled={busy}
                    onClick={() => openScore(take)}><Music2 aria-hidden="true" />查看曲谱</button>}
                  <button type="button" className="action" disabled={busy} onClick={() => replayTake(take)}>
                    <Play aria-hidden="true" />按键回放
                  </button>
                  <button type="button" className="action" aria-label={"删除" + take.title}
                    disabled={busy} onClick={() => setPending(take.id)}><Trash2 aria-hidden="true" /></button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
