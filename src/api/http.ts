import http from 'http';

export const MAX_BODY_BYTES = 32 * 1024;

const DEFAULT_ORIGIN = 'https://queima-buchinho.antonio-code.duckdns.org';
/** Origens do webview do app Tauri (Android/Windows: http(s)://tauri.localhost; macOS/Linux/iOS: tauri://localhost). */
const APP_ORIGINS = ['http://tauri.localhost', 'https://tauri.localhost', 'tauri://localhost'];

/** PWA origin (or a comma-separated list in DASHBOARD_CORS_ORIGIN) plus the installed app's webview. Never `*` on a token API. */
export const allowedOrigins = (): string[] =>
  [...(process.env.DASHBOARD_CORS_ORIGIN || DEFAULT_ORIGIN).split(',').map((o) => o.trim()).filter(Boolean), ...APP_ORIGINS];

/** Reflects the request origin only when allowed; otherwise falls back to the PWA origin (browser blocks the rest). */
export function corsHeaders(origin?: string): Record<string, string> {
  const list = allowedOrigins();
  return {
    'Access-Control-Allow-Origin': origin && list.includes(origin) ? origin : list[0],
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type, Idempotency-Key',
    Vary: 'Origin',
  };
}
export const CORS_HEADERS = corsHeaders();

/** Erro com status HTTP: o router converte em `{ error: code }`. */
export class HttpError extends Error {
  constructor(public readonly status: number, public readonly code: string) {
    super(code);
    this.name = 'HttpError';
  }
}

export function send(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'Content-Type': 'application/json', ...corsHeaders(res.req?.headers.origin) });
  res.end(JSON.stringify(body));
}

/** Lê o corpo JSON com limite de tamanho. Corpo vazio vira `{}`. */
export function readJson(req: http.IncomingMessage, limit = MAX_BODY_BYTES): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    let aborted = false;
    req.on('data', (chunk: Buffer) => {
      if (aborted) return;
      size += chunk.length;
      if (size > limit) {
        aborted = true;
        reject(new HttpError(413, 'payload_too_large'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (aborted) return;
      const raw = Buffer.concat(chunks).toString('utf8').trim();
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new HttpError(400, 'invalid_json'));
      }
    });
    req.on('error', () => reject(new HttpError(400, 'invalid_body')));
  });
}
