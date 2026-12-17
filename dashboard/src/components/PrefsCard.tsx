import { useEffect, useState } from 'react';
import { Button, Select, Slider } from '@juninmd/sonido';
import { api } from '../api/client';
import type { Prefs, PrefsLimits } from '../api/contract';
import { useApp } from '../app/AppProvider';
import { useToast } from '../app/Toast';
import { Panel } from './ui/Panel';

const hh = (h: number): string => `${String(h).padStart(2, '0')}:00`;
const hours = (min: number, max: number) => Array.from({ length: max - min + 1 }, (_, i) => ({ value: String(min + i), label: hh(min + i) }));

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
    <Panel aria-label="Metas e horários">
      <h2>Metas e horários</h2>
      <Slider label="Meta de água" min={limits.waterGoalMl.min} max={limits.waterGoalMl.max} step={limits.waterGoalMl.step}
        format={n => `${n} ml`} value={prefs.waterGoalMl} onChange={v => set({ waterGoalMl: v })} />
      <div className="stats">
        <Select label="Costumo acordar às" value={String(prefs.wakeHour)} options={hours(limits.wakeHour.min, limits.wakeHour.max)}
          onChange={v => set({ wakeHour: Number(v) })} />
        <Select label="Costumo dormir às" value={String(prefs.sleepHour)} options={hours(limits.sleepHour.min, limits.sleepHour.max)}
          onChange={v => set({ sleepHour: Number(v) })} />
      </div>
      <p className="sub">Sem lembrete de água, refeição ou cobrança antes de acordar e depois de dormir. O bom dia das 06:00 e o fechamento das 21:30 seguem fixos.</p>
      <Button variant="primary" loading={saving} onClick={() => void save()}>Salvar metas</Button>
    </Panel>
  );
}
