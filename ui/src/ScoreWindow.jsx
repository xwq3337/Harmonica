import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, BookOpen, ChevronDown, Contrast, Download, Minus, Pin, X } from "lucide-react";
import { keyName, SCORES } from "./scores.js";
import { transcribe } from "./recording.js";
import { overlaySvg, scoreSvg } from "./scoreSvg.js";
import { scoreChannel, songId } from "./scoreChannel.js";
import { transposeScore } from "./transpose.js";

const invoke = window.__TAURI__?.core.invoke;
const previewKey = "harmonica.scorePreview";
const paperLevels = [65, 85, 45];
const svgUrl = svg => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);

function useNotice() {
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);
  return [notice, setNotice];
}

export function OpenScore({ title, index, takes, channelName, targetTonic }) {
  const [notice, setNotice] = useNotice();
  const [opening, setOpening] = useState(false);
  async function open() {
    setOpening(true);
    try {
      const snapshot = JSON.stringify({ index, takes, channelName, targetTonic });
      if (invoke) {
        await invoke("open_score", { title, snapshot });
      } else {
        // A new browser window inherits its own copy of the opener's session storage.
        window.sessionStorage.setItem(previewKey, snapshot);
        try {
          if (!window.open("?score", "_blank", "popup,width=640,height=360")) {
            setNotice("请允许弹出窗口后重试");
          }
        } finally {
          window.sessionStorage.removeItem(previewKey);
        }
      }
    } catch (error) {
      setNotice("打开乐谱失败 · " + error);
    } finally {
      setOpening(false);
    }
  }
  return (
    <div className="open-score">
      <button className="action" type="button" onClick={open} disabled={opening} title="打开乐谱">
        <BookOpen aria-hidden="true" />打开乐谱
      </button>
      {notice && <span role="status">{notice}</span>}
    </div>
  );
}

function buildLibrary({ index, takes, targetTonic = null }) {
  const songs = [...SCORES, ...takes.map(transcribe)];
  if (!songs[index]) throw new Error("找不到当前乐谱");
  return { songs, index, targetTonic };
}

function TransposePicker({ value, onChange }) {
  return (
    <label className="score-transpose" title="按原调与游戏首调的半音差换算指法">
      移调{value != null && " · " + keyName(value).slice(2)}<ChevronDown aria-hidden="true" />
      <select aria-label="移调" value={value ?? ""}
        onChange={event => onChange(event.target.value === "" ? null : Number(event.target.value))}>
        <option value="">原调</option>
        {Array.from({ length: 12 }, (_, tonic) => (
          <option key={tonic} value={tonic}>移调到 {keyName(tonic).slice(2)} 调{tonic === 0 && "（游戏默认）"}</option>
        ))}
      </select>
    </label>
  );
}

async function readPreview() {
  const snapshot = JSON.parse(invoke ? await invoke("score_preview") : window.sessionStorage.getItem(previewKey));
  if (!snapshot) throw new Error("请从曲谱跟练重新打开乐谱");
  return snapshot;
}

export function ScoreWindow({ nativeWindow }) {
  const [library, setLibrary] = useState(null);
  const channel = useRef(null);
  const sourceSong = library?.songs[library.index];
  const targetTonic = library?.targetTonic;
  const song = useMemo(() => transposeScore(sourceSong, targetTonic), [sourceSong, targetTonic]);
  const preview = useMemo(() => {
    if (!song) return null;
    const svg = scoreSvg(song);
    return { title: song.title, svg, src: svgUrl(overlaySvg(svg)) };
  }, [song]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useNotice();
  const [pinned, setPinned] = useState(false);
  const [pinBusy, setPinBusy] = useState(!!nativeWindow);
  const [saving, setSaving] = useState(false);
  const [level, setLevel] = useState(0);
  const paperLabel = "底色不透明度 " + paperLevels[level] + "%，点击切换";
  const reportError = e => setNotice("窗口操作失败 · " + e);

  useEffect(() => {
    let closed = false;
    readPreview().then(snapshot => {
      if (closed) return;
      setLibrary(buildLibrary(snapshot));
      channel.current = scoreChannel(snapshot.channelName, {
        library: data => setLibrary(buildLibrary(data)),
        transpose: value => setLibrary(previous => ({ ...previous, targetTonic: value })),
        select: id => setLibrary(previous => {
          const index = previous.songs.findIndex(item => songId(item) === id);
          return index < 0 ? previous : { ...previous, index };
        }),
      });
    }).catch(e => setError("无法读取乐谱 · " + e));
    nativeWindow?.isAlwaysOnTop().then(setPinned)
      .catch(e => setNotice("无法读取置顶状态 · " + e))
      .finally(() => setPinBusy(false));
    return () => {
      closed = true;
      channel.current?.close();
    };
  }, [nativeWindow]);

  useEffect(() => {
    if (!song) return;
    setError("");
    setNotice("");
    document.title = song.title + " · 乐谱";
    nativeWindow?.setTitle(document.title).catch(e => setNotice("窗口标题更新失败 · " + e));
  }, [song, nativeWindow]);

  function navigate(step) {
    const { songs, index } = library;
    const next = (index + step + songs.length) % songs.length;
    setLibrary({ ...library, index: next });
    channel.current.select(songs[next]);
  }

  function transpose(value) {
    setLibrary({ ...library, targetTonic: value });
    channel.current.transpose(value);
  }

  async function togglePin() {
    setPinBusy(true);
    try {
      await nativeWindow.setAlwaysOnTop(!pinned);
      setPinned(!pinned);
    } catch (e) {
      setNotice("切换置顶失败 · " + e);
    } finally {
      setPinBusy(false);
    }
  }

  async function download() {
    setSaving(true);
    try {
      if (invoke) {
        const file = await invoke("save_score", { title: preview.title, svg: preview.svg });
        setNotice("已保存到下载文件夹 · " + file);
      } else {
        const link = document.createElement("a");
        link.href = svgUrl(preview.svg);
        link.download = preview.title + ".svg";
        link.click();
      }
    } catch (e) {
      setNotice("下载失败 · " + e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="score-window" data-pinned={pinned} data-paper={paperLevels[level]}>
      {library && <div className="score-toolbar score-navigation" role="group" aria-label="切换乐谱">
        <button type="button" aria-label="上一首" title="上一首" onClick={() => navigate(-1)}>
          <ArrowLeft aria-hidden="true" />
        </button>
        <button type="button" aria-label="下一首" title="下一首" onClick={() => navigate(1)}>
          <ArrowRight aria-hidden="true" />
        </button>
        <TransposePicker value={targetTonic} onChange={transpose} />
      </div>}
      <div className="score-toolbar" role="group" aria-label="乐谱窗口控制">
        {nativeWindow && (
          <button type="button" className="pin-score" aria-label="钉住" aria-pressed={pinned}
            title={pinned ? "取消置顶" : "钉住窗口，始终置顶"} disabled={pinBusy} onClick={togglePin}>
            <Pin aria-hidden="true" />
          </button>
        )}
        <button type="button" aria-label={paperLabel} title={paperLabel}
          onClick={() => setLevel((level + 1) % paperLevels.length)}>
          <Contrast aria-hidden="true" />
        </button>
        <button type="button" aria-label="下载 SVG" title="下载 SVG" disabled={!preview || saving} onClick={download}>
          <Download aria-hidden="true" />
        </button>
        {nativeWindow && <>
          <button type="button" aria-label="最小化" title="最小化" onClick={() => nativeWindow.minimize().catch(reportError)}>
            <Minus aria-hidden="true" />
          </button>
          <button type="button" className="close-score" aria-label="关闭乐谱" title="关闭乐谱"
            onClick={() => nativeWindow.close().catch(reportError)}>
            <X aria-hidden="true" />
          </button>
        </>}
        {notice && <span role="status">{notice}</span>}
      </div>
      <main key={song && songId(song)} className="score-paper" tabIndex={0} aria-label="简谱" data-tauri-drag-region="">
        {error ? <p role="alert">{error}</p> : preview ?
          <img src={preview.src} alt={preview.title + "简谱"} draggable="false"
            onError={() => setError("无法显示简谱，请尝试下载 SVG")} /> : <p>正在打开乐谱…</p>}
      </main>
      {nativeWindow && <div className="resize-grip" title="拖动调整大小"
        onMouseDown={e => {
          if (e.button === 0) nativeWindow.startResizeDragging("SouthEast").catch(reportError);
        }} />}
    </div>
  );
}
