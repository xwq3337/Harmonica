import { Recorder } from "./Recorder.jsx";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { AudioLines, Check, ChevronsUpDown, CircleDot, Hash, Minus, Music2, Play, Plus, Square, X } from "lucide-react";
import { displayedOctave, keyName, meterLabel, KEY_LABELS, NUMERALS } from "./scores.js";
import { demoIndicators, MOUSE } from "./tuning.js";
import { useInstrument } from "./useInstrument.js";
import { beatLabel, scoreCursor, scoreDisplay } from "./scoreDisplay.js";
import { OpenScore, ScoreWindow } from "./ScoreWindow.jsx";
import "./style.css";

const nativeWindow = window.__TAURI__?.window.getCurrentWindow();

function Titlebar({ section, setSection, reportWindowError }) {
  function windowAction(method) {
    nativeWindow[method]().catch(reportWindowError);
  }

  return (
    <header className="titlebar" data-tauri-drag-region="">
      <div className="title-leading" data-tauri-drag-region="deep">
        <div className="window-controls" aria-label="窗口控制" role="group">
          <button type="button" className="traffic close" aria-label="关闭窗口" title="关闭窗口"
            disabled={!nativeWindow} onClick={() => windowAction("close")}><X aria-hidden="true" /></button>
          <button type="button" className="traffic minimize" aria-label="最小化窗口" title="最小化窗口"
            disabled={!nativeWindow} onClick={() => windowAction("minimize")}><Minus aria-hidden="true" /></button>
          <button type="button" className="traffic maximize" aria-label="切换窗口大小" title="切换窗口大小"
            disabled={!nativeWindow} onClick={() => windowAction("toggleMaximize")}><Plus aria-hidden="true" /></button>
        </div>
        <div className="brand" data-tauri-drag-region="deep">
          <img className="brand-mark" src="./harmonica.png" alt="" draggable="false" />
          <h1>口琴</h1>
        </div>
      </div>
      <nav className="navigation" aria-label="演奏模式">
        <a href="#instrument" aria-current={section === "instrument" ? "location" : undefined}
          onClick={(event) => { event.preventDefault(); setSection("instrument"); }}>自由演奏</a>
        <a href="#score" aria-current={section === "score" ? "location" : undefined}
          onClick={(event) => { event.preventDefault(); setSection("score"); }}>曲谱跟练</a>
      </nav>
      <span className="version" title="应用版本">v0.1.0</span>
    </header>
  );
}

const ScoreNote = React.memo(function ScoreNote({ lyricActive, event, separated, current, passed, start, tabbable }) {
  const { key, beats, accidental } = event;
  const octave = displayedOctave(event);
  const register = Math.abs(octave) > 1 ? (octave > 0 ? "高" : "低") + Math.abs(octave) + "个八度"
    : octave > 0 ? "高音" : octave < 0 ? "低音" : "";
  const alteration = accidental > 0 ? "升" : accidental < 0 ? "降" : "";
  const symbol = accidental > 0 ? "♯" : accidental < 0 ? "♭" : undefined;
  const pitch = register + alteration + NUMERALS[key];
  const classes = [separated && "bar-start", key === null && "rest", passed && "passed"]
    .filter(Boolean).join(" ");

  return (
    <li className={classes} aria-current={current ? "step" : undefined}>
      {event.span > 0 && (
        <svg className="slur" data-active={lyricActive} aria-hidden="true"
          style={{ "--steps": event.span, "--bars": event.bars }}
          viewBox="0 0 100 12" preserveAspectRatio="none">
          <path d="M0 11 C18 -3 82 -3 100 11 C80 0 20 0 0 11" fill="currentColor" />
        </svg>
      )}
      <span className="score-pitch" aria-hidden="true"
        data-register={octave} data-accidental={symbol} data-octave={octave > 0 ? "high" : octave < 0 ? "low" : undefined}>
        {event.spoken ? "×" : key === null ? "0" : NUMERALS[key]}
      </span>
      <span className="sr-only">{event.spoken ? "念白" : key === null ? "休止" : pitch}，{beats === 1/3 ? "三分之一" : beats} 拍</span>
      <span className="note-lyric" data-active={lyricActive}>
        {event.extend ? <span className="sr-only">换音续唱{event.lyric}</span> : event.lyric}
      </span>
      {beats !== 1 && <span className="note-length" aria-hidden="true">{beatLabel(beats)}</span>}
      {key !== null && !event.tied && (
        <button type="button" className="practice-marker" data-position={event.position}
          tabIndex={tabbable ? 0 : -1} aria-pressed={start}
          aria-label={pitch + (event.lyric || "") + "，起点"}
          title={start ? "取消起点" : "设为起点"} />
      )}
    </li>
  );
});

function Picker({ id, label, items, selected, onSelect, columns = 1, prefix, disabled }) {
  const root = useRef(null);
  const trigger = useRef(null);
  const [active, setActive] = useState(null);
  const open = active !== null;
  const listId = id + "-list";

  useLayoutEffect(() => {
    if (open) root.current.querySelector('[role="option"][data-active="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [active, open]);

  useEffect(() => {
    if (!open) return;
    function dismiss(event) {
      if (!root.current.contains(event.target)) setActive(null);
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);

  function choose(index) {
    setActive(null);
    if (index !== selected) onSelect(index);
    trigger.current.focus({ preventScroll: true });
  }

  function handleKey(event) {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        const step = event.key === "ArrowDown" ? columns : -columns;
        setActive(open ? (active + step + items.length) % items.length : selected);
        break;
      }
      case "ArrowLeft":
      case "ArrowRight":
        if (columns === 1) return;
        setActive(((active ?? selected) + (event.key === "ArrowRight" ? 1 : -1) + items.length) % items.length);
        break;
      case "Home": setActive(0); break;
      case "End": setActive(items.length - 1); break;
      case "Enter":
      case " ":
        if (open) choose(active);
        else setActive(selected);
        break;
      case "Escape":
        if (!open) return;
        setActive(null);
        break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
  }

  return (
    <div className={"picker " + id + "-picker"} ref={root}>
      <button type="button" className="picker-trigger" ref={trigger} role="combobox" disabled={disabled}
        aria-label={label + "，" + items[selected].title} aria-expanded={open}
        aria-controls={listId} aria-haspopup="listbox"
        aria-activedescendant={open ? id + "-" + active : undefined}
        onKeyDown={handleKey} onBlur={() => setActive(null)}
        onClick={(event) => {
          event.currentTarget.focus({ preventScroll: true });
          setActive(open ? null : selected);
        }}>
        {prefix && <span>{prefix}</span>}{items[selected].title}<ChevronsUpDown aria-hidden="true" />
      </button>
      <ul id={listId} role="listbox" aria-label={label} hidden={!open}
        style={{ "--columns": columns }}
        onMouseDown={(event) => event.preventDefault()}>
        {items.map(({ title }, index) => (
          <li key={index} id={id + "-" + index} role="option" aria-selected={selected === index}
            data-active={active === index} onPointerMove={() => setActive(index)}
            onClick={() => choose(index)}>
            {title}{index === selected && <Check aria-hidden="true" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ReferenceLyrics({ song }) {
  const dialog = useRef(null);
  return (
    <>
      <button className="action" type="button" aria-haspopup="dialog"
        onClick={() => dialog.current.showModal()}>歌词</button>
      <dialog ref={dialog} className="reference-lyrics" aria-labelledby="lyrics-title"
        closedby="any" onMouseDown={event => event.stopPropagation()}>
        <div className="panel-header">
          <h2 id="lyrics-title">{song.title} · 完整歌词</h2>
          <button className="action" type="button" aria-label="关闭歌词" onClick={() => dialog.current.close()}>
            <X aria-hidden="true" />
          </button>
        </div>
        <p className="lyrics-hint">示范与跟练仅覆盖简谱节选，歌词按乐句配对。</p>
        <div className="lyrics-text" tabIndex={0}>
          {song.referenceLyrics.map((verse, index) => <p key={index}>{verse}</p>)}
        </div>
      </dialog>
    </>
  );
}

function ScorePanel({ player, startDemo, startPractice, windowError }) {
  const { activity, song, songIndex, selectSong, stop, startPosition, chooseStartPosition } = player;
  const { mode, position, mistakes, message, tone } = activity;
  const strip = useRef(null);

  const display = useMemo(() => scoreDisplay(song.notes), [song.notes]);
  const { cells, positions } = display;
  const { startCell, cellIndex, scrollIndex } = scoreCursor(display, activity, startPosition);
  const tabCell = startCell ?? cells.findIndex(n => n.key !== null && !n.tied);
  const currentNote = song.notes[position];
  const notation = currentNote && currentNote.tonic !== song.tonic ? keyName(currentNote.tonic, song) : song.notation;
  const activeLyric = cells[cellIndex]?.lyricIndex;
  const [stripWidth, setStripWidth] = useState(0);
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setStripWidth(entry.contentRect.width));
    observer.observe(strip.current);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const scroller = strip.current;
    const row = scroller.firstElementChild;
    const item = row.children[scrollIndex];
    if (scrollIndex < 0) {
      scroller.scrollLeft = 0;
      return;
    }
    if (!item) return;

    let frame;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    function follow() {
      cancelAnimationFrame(frame);
      const width = scroller.clientWidth;
      const limit = scroller.scrollWidth - width;
      if (limit <= 0) return;
      const center = (node) => node.offsetLeft + node.offsetWidth / 2;
      const from = center(item);
      const to = center(item.nextElementSibling ?? item);
      const offset = (x) => Math.min(limit, Math.max(0, x - width * 0.45));

      if (reduced.matches && from - item.offsetWidth / 2 >= scroller.scrollLeft &&
          from + item.offsetWidth / 2 <= scroller.scrollLeft + width) return;
      if (mode !== "demo" || !activity.timing || !currentNote || reduced.matches) {
        scroller.scrollTo({ left: offset(from), behavior: reduced.matches ? "auto" : "smooth" });
        return;
      }

      // Use the note's absolute beat times, even when React commits a little late.
      const msPerBeat = activity.timing.duration / currentNote.beats;
      const start = activity.timing.start - positions[position].offset * msPerBeat;
      const duration = cells[cellIndex].beats * msPerBeat;
      function move(now) {
        const fraction = Math.min(1, Math.max(0, (now - start) / duration));
        scroller.scrollLeft = offset(from + (to - from) * fraction);
        if (fraction < 1) frame = requestAnimationFrame(move);
      }
      if (offset(from) === offset(to)) scroller.scrollLeft = offset(from);
      else move(performance.now());
    }

    follow();
    reduced.addEventListener("change", follow);
    return () => {
      reduced.removeEventListener("change", follow);
      cancelAnimationFrame(frame);
    };
  }, [position, songIndex, mode, activity.timing, stripWidth, currentNote, cells, cellIndex, positions, scrollIndex]);

  function moveMarkerFocus(event) {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const buttons = event.currentTarget.querySelectorAll(".practice-marker");
    const index = Array.prototype.indexOf.call(buttons, event.target);
    if (index < 0) return;
    event.preventDefault();
    buttons[index + (event.key === "ArrowLeft" ? -1 : 1)]?.focus();
  }

  return (
    <section id="score" className="panel score-panel" aria-labelledby="score-title">
      <div className="panel-header">
        <div className="section-title">
          <span className="section-icon" aria-hidden="true"><Music2 /></span>
          <h2 id="score-title">曲谱与跟练</h2>
        </div>
        <div className="score-picker">
          <span className="tempo">
            {song.notation && <>{notation} · {meterLabel(currentNote ?? song)} · </>}
            {song.excerpt && "节选 · "}{song.assumed && "练习速度 "}
            {currentNote?.bpm ?? song.bpm} 拍/分
          </span>
          <Picker id="song" label="选择曲目" items={player.songs} selected={songIndex} onSelect={selectSong} />
          {song.referenceLyrics && <ReferenceLyrics song={song} />}
          <OpenScore key={songIndex} title={song.title} index={songIndex} takes={player.takes}
            channelName={player.channelName} targetTonic={player.targetTonic} />
        </div>
      </div>
      <div className="score-strip" role="region" aria-label="简谱" tabIndex={0} ref={strip}>
        <ol className="score-notes" onKeyDown={moveMarkerFocus} onClick={event => {
          const button = event.target.closest("li")?.querySelector(".practice-marker");
          if (button) chooseStartPosition(Number(button.dataset.position));
        }}>
          {cells.map((event, index) => (
            <ScoreNote key={index} event={event}
              start={index === startCell} tabbable={index === tabCell}
              lyricActive={activeLyric != null && activeLyric === event.lyricIndex} separated={event.startsBar && index > 0}
              current={cellIndex === index} passed={index < cellIndex} />
          ))}
        </ol>
      </div>
      {song.provisionalEndings > 0 && (
        <p className="lyric-warning">{song.provisionalEndings} 句的音符多于歌词字数，暂按句尾延唱，位置待核对。</p>
      )}
      <div className="score-footer">
        <div className="score-actions" role="group" aria-label="曲谱操作">
          <button className="action" type="button" aria-pressed={mode === "demo"} onClick={startDemo}>
            <Play className="play-icon" aria-hidden="true" />示范播放
          </button>
          <button className="action primary" type="button" aria-pressed={mode === "practice"} onClick={startPractice}>
            <CircleDot aria-hidden="true" />开始跟练
          </button>
          <button className="action stop-action" type="button" disabled={mode === "idle"} onClick={stop}>
            <Square aria-hidden="true" />停止
          </button>
        </div>
        <div className="practice-status" role="status">
          <span className="status-message" data-tone={windowError ? "error" : tone}>
            {windowError ?? (startCell != null && mode === "idle" && position < 0 ? "已设置起点" : message)}
          </span>
          {startCell != null && mode === "idle" && (
            <button type="button" className="reset-start" onClick={() => chooseStartPosition(null)}>恢复从头</button>
          )}
          {mistakes !== null && <span className="mistakes">失误 {mistakes} 次</span>}
        </div>
      </div>
    </section>
  );
}

function Reed({ index, label, sounding, target, rejected, press, release }) {
  const classes = ["reed", sounding && "sounding", target && "target", rejected && "rejected"]
    .filter(Boolean).join(" ");
  const pointerSource = (event) => "pointer-" + event.pointerId;
  const releasePointer = (event) => release(pointerSource(event));

  return (
    <button
      className={classes}
      aria-pressed={sounding}
      type="button"
      aria-label={(index === 7 ? "高音 " : "") + NUMERALS[index] + "，按键 " + label}
      onMouseDown={(event) => { if (event.button === 0) press(index, "mouse-reed"); }}
      onPointerDown={(event) => {
        if (event.pointerType === "mouse" || event.button !== 0) return;
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        press(index, pointerSource(event));
      }}
      onPointerUp={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={releasePointer}
      onClick={(event) => {
        // Enter, Space and assistive technology activate the native button via click.
        if (event.detail === 0) {
          press(index, "activation");
          release("activation");
        }
      }}>
      <span className={"reed-pitch" + (index === 7 ? " high" : "")}>{NUMERALS[index]}</span>
      <kbd>{label}</kbd>
    </button>
  );
}

const tonics = ["C", "C♯ / D♭", "D", "D♯ / E♭", "E", "F", "F♯ / G♭", "G", "G♯ / A♭", "A", "A♯ / B♭", "B"]
  .map(title => ({ title }));

function InstrumentPanel({ player, free }) {
  const { activity, audio, heldKeys, song, tuning, effectiveTuning, shift, toggleHalf, press, release } = player;
  const indicators = tuning.mouse | (activity.mode === "demo" ? demoIndicators(song.notes[activity.position]) : 0);
  const shownTranspose = effectiveTuning.transpose + Number(effectiveTuning.halfStep);
  return (
    <section id="instrument" className="panel instrument-panel" aria-labelledby="instrument-title">
      <div className="instrument-heading">
        <div className="section-title">
          <span className="section-icon" aria-hidden="true"><AudioLines /></span>
          <h2 id="instrument-title">口琴演奏</h2>
        </div>
        <span className="audio-status" data-state={audio.state} role="status">{audio.message}</span>
      </div>
      <div className="reeds" role="group" aria-label="八个口琴音符">
        {KEY_LABELS.map((label, index) => (
          <Reed key={label} index={index} label={label} press={press} release={release}
            sounding={heldKeys.includes(index)}
            target={player.targetKey === index} rejected={activity.rejectedKey === index} />
        ))}
      </div>
      <div className="instrument-footer">
        {free && (
          <Picker id="tonic" label="自由演奏主音" prefix="1 =" items={tonics} columns={3}
            selected={player.tonic} onSelect={player.setTonic} disabled={activity.mode === "replay"} />
        )}
        <fieldset className="tuning" data-demo={activity.mode === "demo"}
          disabled={activity.mode === "replay"} role="group" aria-label="音高控制">
          <button className="tune-button" type="button" disabled={tuning.transpose === -12}
            data-held={Boolean(indicators & MOUSE.lower)} onClick={() => shift(-1)}>
            <Minus aria-hidden="true" />降调
          </button>
          <button className="tune-button half-button" type="button" aria-pressed={tuning.halfStep}
            data-held={Boolean(indicators & MOUSE.half)} onClick={toggleHalf}>
            <Hash aria-hidden="true" />半音
          </button>
          <button className="tune-button" type="button" disabled={tuning.transpose === 12}
            data-held={Boolean(indicators & MOUSE.raise)} onClick={() => shift(1)}>
            <Plus aria-hidden="true" />升调
          </button>
          <output className="transpose" aria-label="总移调半音数">{shownTranspose > 0 ? "+" : ""}{shownTranspose}</output>
        </fieldset>
      </div>
    </section>
  );
}

function ResizeGrip({ reportWindowError }) {
  const drag = useRef(null);
  const pendingSize = useRef(null);
  const resizing = useRef(false);

  if (!nativeWindow) return null;

  async function applyResize() {
    resizing.current = true;
    while (pendingSize.current) {
      const size = pendingSize.current;
      pendingSize.current = null;
      try {
        await nativeWindow.setSize(size);
      } catch (error) {
        reportWindowError(error);
        drag.current = null;
        pendingSize.current = null;
      }
    }
    resizing.current = false;
  }

  function stopResize(event) {
    if (drag.current?.pointer === event.pointerId) drag.current = null;
  }

  return (
    <span className="resize-grip" aria-hidden="true"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drag.current = {
          pointer: event.pointerId, x: event.screenX, y: event.screenY,
          width: window.innerWidth, height: window.innerHeight,
        };
      }}
      onPointerMove={(event) => {
        const origin = drag.current;
        if (origin?.pointer !== event.pointerId) return;
        const { LogicalSize } = window.__TAURI__.dpi;
        pendingSize.current = new LogicalSize(
          Math.max(680, origin.width + event.screenX - origin.x),
          Math.max(640, origin.height + event.screenY - origin.y),
        );
        if (!resizing.current) applyResize();
      }}
      onPointerUp={stopResize} onPointerCancel={stopResize} onLostPointerCapture={stopResize}
    />
  );
}

function App() {
  const [section, setSection] = useState("instrument");
  const player = useInstrument(section === "instrument");
  const [windowError, setWindowError] = useState(null);

  function reportWindowError(error) {
    console.error(error);
    setWindowError("窗口操作失败");
  }

  function start(run) {
    setSection("score");
    setWindowError(null);
    run();
  }

  return (
    <div className="app">
      <Titlebar section={section} setSection={(next) => {
        if (next !== section && player.activity.mode !== "idle") player.stop();
        setSection(next);
      }} reportWindowError={reportWindowError} />
      <main className="workspace" data-section={section} onContextMenu={(event) => event.preventDefault()}>
        {section === "instrument" ? (
          <Recorder player={player} windowError={windowError} openScore={(take) => {
            player.selectSong(player.songs.findIndex(song => song.id === take.id));
            setSection("score");
          }} />
        ) : (
          <ScorePanel player={player} windowError={windowError}
            startDemo={() => start(player.startDemo)} startPractice={() => start(player.startPractice)} />
        )}
        <InstrumentPanel player={player} free={section === "instrument"} />
      </main>
      <ResizeGrip reportWindowError={reportWindowError} />
    </div>
  );
}

const isPreview = nativeWindow ? nativeWindow.label.startsWith("score-") : window.location.search === "?score";
if (isPreview) document.documentElement.classList.add("score-overlay");
createRoot(document.getElementById("root")).render(isPreview ? <ScoreWindow nativeWindow={nativeWindow} /> : <App />);
