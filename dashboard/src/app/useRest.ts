import { useCallback, useEffect, useState } from 'react';
import { addRest, remainingMs, type Rest } from '../lib/rest';
import { readJson, writeJson } from '../lib/storage';

const KEY = 'qb.rest';

/** Avisa o fim: vibra onde dá; no iPhone, que não vibra pela web, toca dois bipes curtos. */
function alertDone(): void {
  if (navigator.vibrate?.([180, 90, 180])) return;
  try {
    const ctx = new AudioContext();
    [0, 0.25].forEach(at => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.15;
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + at);
      osc.stop(ctx.currentTime + at + 0.12);
    });
    setTimeout(() => void ctx.close(), 800);
  } catch { /* sem áudio: o aviso na tela basta */ }
}

/** Mantém a tela acesa enquanto conta (40 a 60 s é mais do que o bloqueio automático de muitos celulares). */
function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active) return;
    let lock: WakeLockSentinel | undefined;
    let ended = false;
    navigator.wakeLock?.request('screen').then(l => { if (ended) void l.release(); else lock = l; }).catch(() => undefined);
    return () => { ended = true; void lock?.release(); };
  }, [active]);
}

/** Descanso em andamento, com o tempo que falta; o que já tinha vencido ao abrir a tela é ignorado. */
export function useRest() {
  const [rest, setRest] = useState<Rest | null>(() => {
    const saved = readJson<Rest | null>(KEY, null);
    return saved && remainingMs(saved, Date.now()) > 0 ? saved : null;
  });
  const [now, setNow] = useState(() => Date.now());
  const left = rest ? remainingMs(rest, now) : 0;
  const running = left > 0;

  const set = useCallback((next: Rest | null) => { setNow(Date.now()); setRest(next); writeJson(KEY, next); }, []);

  useEffect(() => {
    if (!running || !rest) return;
    const tick = () => { const t = Date.now(); setNow(t); if (remainingMs(rest, t) === 0) alertDone(); };
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [rest, running]);

  // Terminou: o aviso fica 20 s e sai sozinho.
  useEffect(() => {
    if (!rest || running) return;
    const id = setTimeout(() => set(null), 20_000);
    return () => clearTimeout(id);
  }, [rest, running, set]);

  useWakeLock(running);

  const extend = useCallback((ms: number) => { if (rest) set(addRest(rest, ms, Date.now())); }, [rest, set]);
  return { rest, left, running, setRest: set, extend };
}
