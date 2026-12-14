import { useEffect, useState } from 'react';
import { Button } from '@juninmd/sonido';
import { api } from '../api/client';
import type { Prefs, PrefsLimits } from '../api/contract';
import { useApp } from '../app/AppProvider';
import { useToast } from '../app/Toast';

const range = (min: number, max: number): number[] => Array.from({ length: max - min + 1 }, (_, i) => min + i);
const hh = (h: number): string => `${String(h).padStart(2, '0')}:00`;

/** Meta de água e janela acordar–dormir: lembretes só valem dentro dela. */
export function PrefsCard() {
  const toast = useToast();
  const { refresh } = useApp();
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [limits, setLimits] = useState<PrefsLimits | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { api.getPrefs().then(r => { setPrefs(r.prefs); setLimits(r.limits); }).catch(() => undefined); }, []);
  if (!prefs || !limits) return null;

  const set = (patch: Partial<Prefs>) => setPrefs({ ...prefs, ...patch });
  const save = async () => {
    setSaving(true);
    try { setPrefs((await api.savePrefs(prefs)).prefs); toast('Metas salvas.'); await refresh(); }
    catch { toast('Não consegui salvar agora.'); }
    finally { setSaving(false); }
  };

  return (
    <section className="card">
      <h2>Metas e horários</h2>
      <label className="prefs-field">
        <span>Meta de água: <b>{prefs.waterGoalMl} ml</b></span>
        <input type="range" min={limits.waterGoalMl.min} max={limits.waterGoalMl.max} step={limits.waterGoalMl.step}
          value={prefs.waterGoalMl} onChange={e => set({ waterGoalMl: Number(e.target.value) })} />
      </label>
      <label className="prefs-field">
        <span>Costumo acordar às</span>
        <select value={prefs.wakeHour} onChange={e => set({ wakeHour: Number(e.target.value) })}>
          {range(limits.wakeHour.min, limits.wakeHour.max).map(h => <option key={h} value={h}>{hh(h)}</option>)}
        </select>
      </label>
      <label className="prefs-field">
        <span>Costumo dormir às</span>
        <select value={prefs.sleepHour} onChange={e => set({ sleepHour: Number(e.target.value) })}>
          {range(limits.sleepHour.min, limits.sleepHour.max).map(h => <option key={h} value={h}>{hh(h)}</option>)}
        </select>
      </label>
      <p className="sub">Sem lembrete de água, refeição ou cobrança antes de acordar e depois de dormir. O bom dia das 06:00 e o fechamento das 21:30 seguem fixos.</p>
      <Button variant="primary" disabled={saving} onClick={() => void save()}>Salvar</Button>
    </section>
  );
}
