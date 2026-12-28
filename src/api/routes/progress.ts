import { bodySeriesService, BODY_TYPES, type BodyType } from '../../features/body/body-series.service';
import { sleepService } from '../../features/sleep/sleep.service';
import { readOr503 } from '../database-read';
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
      readOr503(sleepService.getProgress(userId, daysParam(url.searchParams.get('days'), 7), { strict: true })))
    .add('GET', '/api/dashboard/body', async ({ userId, url }) => {
      const type = url.searchParams.get('type') as BodyType;
      if (!BODY_TYPES.includes(type)) throw new HttpError(400, 'invalid_type');
      const days = daysParam(url.searchParams.get('days'), 30);
      return { type, points: await readOr503(bodySeriesService.getSeries(userId, type, days, { strict: true })) };
    });
}
