import { prefsService } from '../../features/prefs/prefs.service';
import { PREF_LIMITS, type UserPrefs } from '../../features/prefs/prefs';
import { HttpError } from '../http';
import { asObject, reqNumber } from '../validate';
import type { Router } from '../router';

export function prefsRoutes(router: Router): void {
  router
    .add('GET', '/api/prefs', async ({ userId }) => ({ prefs: await prefsService.get(userId), limits: PREF_LIMITS }))
    .add('PUT', '/api/prefs', async ({ userId, body }) => {
      const data = asObject(await body());
      const wanted: UserPrefs = {
        waterGoalMl: reqNumber(data, 'waterGoalMl'),
        wakeHour: reqNumber(data, 'wakeHour'),
        sleepHour: reqNumber(data, 'sleepHour'),
      };
      const saved = await prefsService.save(userId, wanted);
      if (!saved) throw new HttpError(400, 'invalid_prefs');
      return { prefs: saved };
    });
}
