import { bodySeriesService, BODY_TYPES, type BodyType } from '../../features/body/body-series.service';
import { sleepService } from '../../features/sleep/sleep.service';
import { HttpError } from '../http';
import type { Router } from '../router';

const DAY_OPTIONS = [7, 30, 90];

function daysParam(raw: string | null, fallback: number): number {
  const days = raw === null ? fallback : Number(raw);
  if (!DAY_OPTIONS.includes(days)) throw new HttpError(400, 'invalid_days');
  return days;
}

export function progressRoutes(router: Router): void {
  router
    .add('GET', '/api/dashboard/sleep', ({ userId, url }) =>
      sleepService.getProgress(userId, daysParam(url.searchParams.get('days'), 7)))
    .add('GET', '/api/dashboard/body', async ({ userId, url }) => {
      const type = url.searchParams.get('type') as BodyType;
      if (!BODY_TYPES.includes(type)) throw new HttpError(400, 'invalid_type');
      return { type, points: await bodySeriesService.getSeries(userId, type, daysParam(url.searchParams.get('days'), 30)) };
    });
}
