import { useEffect, useRef, useState } from 'react';
import { fmtTime } from '../util.js';

export default function TimerStrip({ open, streak, exerciseCount, timer, setTimer }) {
  const [, force] = useState(0);
  const raf = useRef(null);

  useEffect(() => {
    if (!timer.running) return;
    const tick = () => { force(x => x + 1); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [timer.running]);

  if (!open) return null;

  const elapsed = timer.running ? Date.now() - timer.start : timer.elapsed;

  const start = () => setTimer(t => ({ ...t, running: true, start: Date.now() - t.elapsed }));
  const stop = () => setTimer(t => ({ ...t, running: false, elapsed: Date.now() - t.start }));
  const reset = () => setTimer(t => ({ ...t, running: false, elapsed: 0 }));

  return (
    <div className="timer-strip">
      <div className="timer-inner">
        <div className="timer-stat">
          <div className="timer-stat-num">{streak}</div>
          <div className="timer-stat-lbl">Streak</div>
        </div>
        <div className={`timer-disp${timer.running ? ' running' : ''}`}>{fmtTime(elapsed)}</div>
        <div className="timer-btns">
          <button className="t-btn reset" onClick={reset}>Reset</button>
          {timer.running
            ? <button className="t-btn stop" onClick={stop}>Stop</button>
            : <button className="t-btn go" onClick={start}>Start</button>}
        </div>
        <div className="timer-stat">
          <div className="timer-stat-num">{exerciseCount}</div>
          <div className="timer-stat-lbl">Übungen</div>
        </div>
      </div>
    </div>
  );
}
