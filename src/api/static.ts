import fs from 'fs';
import http from 'http';
import path from 'path';
import { compressedFile, isCompressible, pickEncoding } from './compress';

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.webp': 'image/webp', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8', '.map': 'application/json',
};

export const getPwaDistDir = (): string =>
  path.resolve(process.env.PWA_DIST_DIR || path.join(process.cwd(), 'dashboard', 'dist'));

const fileStat = (p: string): Promise<fs.Stats | null> =>
  fs.promises.stat(p).then(s => (s.isFile() ? s : null), () => null);

/** Arquivos com hash em /assets nunca mudam; o resto precisa revalidar (sw.js, manifest, index). */
const cacheControl = (rel: string): string =>
  rel.startsWith(`assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache';

async function sendFile(req: http.IncomingMessage, res: http.ServerResponse, file: string, stat: fs.Stats, rel: string): Promise<void> {
  const headers: http.OutgoingHttpHeaders = {
    'Content-Type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream',
    'Cache-Control': cacheControl(rel),
    'X-Content-Type-Options': 'nosniff',
  };
  // JS e CSS do app passam de 300 kB crus; comprimidos chegam ao celular em ~1/4 do tamanho.
  const compressible = isCompressible(file, stat.size);
  if (compressible) headers.Vary = 'Accept-Encoding';
  const encoding = compressible ? pickEncoding(req.headers['accept-encoding']) : null;
  if (encoding) {
    const body = await compressedFile(file, stat, encoding);
    res.writeHead(200, { ...headers, 'Content-Encoding': encoding, 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
    return;
  }
  res.writeHead(200, { ...headers, 'Content-Length': stat.size });
  if (req.method === 'HEAD') return void res.end();
  fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
}

/**
 * Serve o PWA buildado (sem auth: só o app shell; os dados ficam atrás do token em /api).
 * Devolve `false` quando não cuida do pedido (sem build, método ou pasta fora do dist).
 */
export async function servePwa(req: http.IncomingMessage, res: http.ServerResponse): Promise<boolean> {
  if (req.method !== 'GET' && req.method !== 'HEAD') return false;
  const root = getPwaDistDir();
  const index = path.join(root, 'index.html');
  const indexStat = await fileStat(index);
  if (!indexStat) return false;

  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(req.url ?? '/', 'http://localhost').pathname);
  } catch {
    return false;
  }
  if (pathname.includes('\0')) return false;

  const file = path.normalize(path.join(root, pathname));
  if (file !== root && !file.startsWith(root + path.sep)) return false;

  const stat = await fileStat(file);
  if (stat) {
    await sendFile(req, res, file, stat, path.relative(root, file));
    return true;
  }
  // Asset inexistente é 404 de verdade; rota do app (sem extensão) cai no index.html do SPA.
  if (path.extname(pathname)) return false;
  await sendFile(req, res, index, indexStat, 'index.html');
  return true;
}
