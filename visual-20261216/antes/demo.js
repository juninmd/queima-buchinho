const today = new Date().toISOString().slice(0, 10);
const days = Array.from({ length: 30 }, (_, i) => {
  const d = new Date(Date.now() - (29 - i) * 864e5).toISOString().slice(0, 10);
  return { date: d, water: 1500 + (i * 137) % 1500, weight: 84 - i * 0.05, trained: i % 3 !== 0, habitsCompleted: (i * 7) % 12, habitsTotal: 12 };
});
const habitDefs = [
  ['agua', '💧', 'Água', 'nutrition'], ['cafe', '🍳', 'Café da manhã', 'nutrition'], ['almoco', '🍗', 'Almoço', 'nutrition'],
  ['cafe_tarde', '🥤', 'Café da tarde', 'nutrition'], ['jantar', '🥗', 'Jantar', 'nutrition'], ['treino', '🏋️', 'Treino', 'fitness'],
  ['cardio', '🏃', 'Cárdio', 'fitness'], ['alongar', '🧘', 'Alongar', 'fitness'], ['dormir', '😴', 'Fui dormir', 'wellness'],
  ['acordar', '⏰', 'Acordei', 'wellness'], ['sol', '☀️', 'Tomar sol', 'wellness'], ['ler', '📚', 'Ler 10 min', 'wellness'],
].map(([key, emoji, label, category]) => ({ key, emoji, label, category }));
const ex = (k, nome, carga) => ({ key: k, nome, aparelho: 'Máquina', img: '', series: 4, reps: '8-12', descansoS: 90, cargaKg: carga, incrementoKg: 2.5 });
const FIX = {
  '/api/app/today': { date: today, weekday: 'Terça-feira', habitDefs, habits: { agua: true, cafe: true, treino: true, dormir: true, acordar: true },
    water: { ml: 1400, goalMl: 3000, paceMl: 1800, celebrationMl: 3000 }, weight: 83.4, body: { height: 175, bodyFat: 18, muscleMass: 40, steps: 6400 },
    streak: 5, trained: false, cardioDone: false, pauseUntil: null },
  '/api/ficha': { trained: false, cardioDone: false, ficha: { planKey: 'a', emoji: '💪', titulo: 'Peito e tríceps', foco: 'Empurrar', metodo: 'Progressão dupla', data: today,
    fase: { semana: 2, bloco: 'A', nome: 'Acúmulo', dica: 'Pare 2 reps antes da falha.', deload: false },
    exercicios: [ex('supino', 'Supino reto', 60), ex('crucifixo', 'Crucifixo', 14), ex('triceps', 'Tríceps corda', 25), ex('paralela', 'Paralela', null), ex('esteira', 'Esteira', null)] } },
  '/api/diet': { day: 'Terça', meals: [{ key: 'cafe', text: 'Ovos e pão integral', done: true }, { key: 'almoco', text: 'Frango, arroz e salada', done: false }, { key: 'cafe_tarde', text: 'Iogurte', done: false }, { key: 'jantar', text: 'Peixe e legumes', done: false }] },
  '/api/ficha/loads': { history: { supino: { points: [{ date: '2026-12-01', loadKg: 55 }, { date: '2026-12-08', loadKg: 57.5 }, { date: '2026-12-15', loadKg: 60 }], recordKg: 60 } } },
  '/api/dashboard/daily': { date: today, water: 1400, waterGoalMl: 3000, weight: 83.4, weightDiff: -0.3, trained: false, streak: 5, habitsCompleted: 5, habitsTotal: 12 },
  '/api/dashboard/weekly': { days: days.slice(-7), workoutsTrained: 5, avgWater: 2200, waterGoalMl: 3000, habitsAvgPct: 62, weightStart: 84, weightEnd: 83.4 },
  '/api/dashboard/monthly': { days, workoutsTrained: 20, avgWater: 2100, waterGoalMl: 3000, habitsAvgPct: 58, weightStart: 85, weightEnd: 83.4 },
  '/api/dashboard/analysis': { message: 'Cinco dias seguidos? Quase acreditei que você leva isso a sério, Lenda.', generatedAt: today, fallback: false },
  '/api/dashboard/sleep': { nights: days.slice(-7).map((d, i) => ({ date: d.date, hours: 6 + (i % 3) })), avgHours: 7 },
  '/api/dashboard/body': { type: 'body_fat', points: days.slice(-10).map((d, i) => ({ date: d.date, value: 19 - i * 0.1 })) },
  '/api/prefs': { prefs: { waterGoalMl: 3000, wakeHour: 6, sleepHour: 23 }, limits: { waterGoalMl: { min: 1500, max: 5000, step: 250 }, wakeHour: { min: 4, max: 10 }, sleepHour: { min: 20, max: 23 } } },
  '/api/pause': { until: null },
  '/api/push/config': { enabled: true, publicKey: null, native: false },
};
// Modo demonstração só para os prints do PR: dados fixos, nenhuma chamada de rede.
localStorage.setItem('qb.config', JSON.stringify({ baseUrl: 'https://demo.invalid', token: 'demo' }));
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = String(input instanceof Request ? input.url : input);
  if (!url.startsWith('https://demo.invalid')) return realFetch(input, init);
  const path = url.replace('https://demo.invalid', '').split('?')[0];
  const body = FIX[path] ?? {};
  return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } });
};
localStorage.setItem('qb.chat', JSON.stringify([
  { id: 'a', me: false, kind: 'text', text: 'Oi. Vai falar comigo ou vai treinar?' },
  { id: 'b', me: true, kind: 'text', text: 'Treinei ontem, hoje é descanso?' },
  { id: 'c', me: false, kind: 'text', text: 'Descanso é terça. Hoje é peito, Lenda. Levanta desse sofá.' },
]));
