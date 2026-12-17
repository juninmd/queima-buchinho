import fs from 'fs';
import path from 'path';
import { promisify } from 'util';
import zlib from 'zlib';

export type Encoding = 'br' | 'gzip';

/** Texto comprime bem; imagens e fontes já vêm comprimidas e só gastariam CPU. */
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.map']);
const MIN_BYTES = 1024;
const MAX_ENTRIES = 64;

const brotli = promisify(zlib.brotliCompress);
const gzip = promisify(zlib.gzip);

/** Brotli quando o navegador aceita (todos os atuais), gzip como reserva. `q=0` recusa a codificação. */
export function pickEncoding(acceptEncoding: string | string[] | undefined): Encoding | null {
  const raw = (Array.isArray(acceptEncoding) ? acceptEncoding.join(',') : acceptEncoding ?? '').toLowerCase();
  const accepted = new Set(
    raw.split(',').map((part) => part.trim().split(';')).filter(([, q]) => !q || !/^q=0(\.0*)?$/.test(q.trim())).map(([name]) => name.trim()),
  );
  if (accepted.has('br')) return 'br';
  if (accepted.has('gzip')) return 'gzip';
  return null;
}

export const isCompressible = (file: string, size: number): boolean =>
  size >= MIN_BYTES && COMPRESSIBLE.has(path.extname(file).toLowerCase());

/**
 * Comprime uma vez e guarda em memória: a chave leva o mtime, então um build novo invalida sozinho.
 * Os arquivos com hash em /assets nunca mudam, então o custo de comprimir é pago uma vez por deploy.
 */
const cache = new Map<string, Promise<Buffer>>();

export function compressedFile(file: string, stat: fs.Stats, encoding: Encoding): Promise<Buffer> {
  const key = `${encoding}:${file}:${stat.mtimeMs}:${stat.size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const job = fs.promises.readFile(file).then((data) =>
    encoding === 'br'
      ? brotli(data, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9, [zlib.constants.BROTLI_PARAM_SIZE_HINT]: data.length } })
      : gzip(data, { level: 9 }),
  );
  job.catch(() => cache.delete(key));
  if (cache.size >= MAX_ENTRIES) cache.delete(cache.keys().next().value as string);
  cache.set(key, job);
  return job;
}

/** Só para testes. */
export const clearCompressionCache = (): void => cache.clear();
