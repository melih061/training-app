import { useEffect, useState } from 'react';
import { fmtTime } from '../util.js';

/* Battery-friendly 1-second stopwatch (replaces 60–120 FPS requestAnimationFrame loop) */
export default function TimerStrip({ open, timer, setTimer }) {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!open || !timer.running) return;
    const bump = () => setTick(x => x + 1);
    const iv = setInterval(bump, 1000);
    document.addEventListener('visibilitychange', bump);
    return () => {
      clearInterval(iv);
      document.removeEventListener('visibilitychange', bump);
    };
  }, [open, timer.running]);

  if (!open) return null;

  const elapsed = timer.running ? Math.max(0, Date.now() - timer.start) : timer.elapsed;

  const start = () => setTimer(t => ({ ...t, running: true, start: Date.now() - t.elapsed }));
  const stop = () => setTimer(t => ({ ...t, running: false, elapsed: Math.max(0, Date.now() - t.start) }));
  const reset = () => setTimer({ running: false, start: null, elapsed: 0 });

  return (
    <div className="timer-strip" role="region" aria-label="Workout-Stoppuhr">
      <div className="timer-inner">
        <div>
          <div className="card-meta">Trainingszeit</div>
          <div className={`timer-disp${timer.running ? ' running' : ''}`}>{fmtTime(elapsed)}</div>
        </div>
        <div className="timer-btns">
          <button className="t-btn" onClick={reset}>Reset</button>
          {timer.running
            ? <button className="t-btn stop" onClick={stop}>Stopp</button>
            : <button className="t-btn go" onClick={start}>Start</button>}
        </div>
      </div>
    </div>
  );
}
