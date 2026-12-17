import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import zlib from 'zlib';
import { clearCompressionCache, pickEncoding } from '../../src/api/compress';
import { startApi } from './helpers';

interface Raw { status: number; headers: http.IncomingHttpHeaders; body: Buffer }

function get(base: string, p: string, acceptEncoding?: string, method = 'GET'): Promise<Raw> {
  const { port } = new URL(base);
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers: acceptEncoding ? { 'Accept-Encoding': acceptEncoding } : {} }, res => {
      const chunks: Buffer[] = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('pickEncoding', () => {
  it('prefere brotli, cai para gzip e respeita q=0', () => {
    expect(pickEncoding('gzip, deflate, br, zstd')).toBe('br');
    expect(pickEncoding('gzip, deflate')).toBe('gzip');
    expect(pickEncoding('br;q=0, gzip;q=0.8')).toBe('gzip');
    expect(pickEncoding(['gzip', 'br'])).toBe('br');
    expect(pickEncoding('identity')).toBeNull();
    expect(pickEncoding(undefined)).toBeNull();
  });
});

describe('PWA estático comprimido', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pwa-gz-'));
  const js = `console.log(${JSON.stringify('x'.repeat(20))});\n`.repeat(400);
  let api: Awaited<ReturnType<typeof startApi>>;

  beforeAll(async () => {
    fs.mkdirSync(path.join(tmp, 'assets'), { recursive: true });
    fs.writeFileSync(path.join(tmp, 'index.html'), '<html>app</html>');
    fs.writeFileSync(path.join(tmp, 'assets', 'app-abc.js'), js);
    fs.writeFileSync(path.join(tmp, 'assets', 'logo.png'), Buffer.alloc(4096, 7));
    process.env.PWA_DIST_DIR = tmp;
    clearCompressionCache();
    api = await startApi();
  });
  afterAll(async () => { delete process.env.PWA_DIST_DIR; fs.rmSync(tmp, { recursive: true, force: true }); await api.close(); });

  it('manda brotli para quem aceita e o conteúdo volta idêntico', async () => {
    const res = await get(api.base, '/assets/app-abc.js', 'gzip, br');
    expect(res.headers['content-encoding']).toBe('br');
    expect(res.headers.vary).toBe('Accept-Encoding');
    expect(Number(res.headers['content-length'])).toBe(res.body.length);
    expect(res.body.length).toBeLessThan(js.length / 4);
    expect(zlib.brotliDecompressSync(res.body).toString()).toBe(js);
    expect(res.headers['cache-control']).toContain('immutable');
  });

  it('usa gzip como reserva e nada quando o cliente não pede', async () => {
    const gz = await get(api.base, '/assets/app-abc.js', 'gzip');
    expect(gz.headers['content-encoding']).toBe('gzip');
    expect(zlib.gunzipSync(gz.body).toString()).toBe(js);
    const plain = await get(api.base, '/assets/app-abc.js');
    expect(plain.headers['content-encoding']).toBeUndefined();
    expect(plain.body.toString()).toBe(js);
  });

  it('não comprime imagem nem arquivo pequeno, e HEAD não manda corpo', async () => {
    expect((await get(api.base, '/assets/logo.png', 'br')).headers['content-encoding']).toBeUndefined();
    expect((await get(api.base, '/', 'br')).headers['content-encoding']).toBeUndefined();
    const head = await get(api.base, '/assets/app-abc.js', 'br', 'HEAD');
    expect(head.status).toBe(200);
    expect(head.headers['content-encoding']).toBe('br');
    expect(head.body.length).toBe(0);
  });
});
