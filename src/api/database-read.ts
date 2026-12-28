import { DatabaseError } from '../utils/errors';
import { HttpError } from './http';

/** 503 = tente de novo: o app avisa que o banco caiu em vez de desenhar um histórico zerado. */
export async function readOr503<T>(read: Promise<T>): Promise<T> {
  try {
    return await read;
  } catch (e) {
    if (e instanceof DatabaseError) throw new HttpError(503, 'database_unavailable');
    throw e;
  }
}
