// Servidor HTTP + Upload de modelos 3D (.glb) para o VICE VI Mobile (GTA 6 Mobile).
//
// Uso:
//   node vice-game/serve.mjs --port 8090 --host 0.0.0.0
//   Página dedicada de envio de GLB: /upload-glb.html

import { createServer } from 'node:http';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('.', import.meta.url));
const MODELS_DIR = join(ROOT, 'assets', 'models');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.glb': 'model/gltf-binary'
};

function sanitizeGlbName(rawName, slot = '') {
  const cleanSlot = String(slot || '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (cleanSlot) return `${cleanSlot}.glb`;

  const base = String(rawName || 'modelo.glb')
    .split(/[/\\]/)
    .pop()
    .replace(/\.glb$/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'modelo';
  return `${base}.glb`;
}

async function listModels() {
  await mkdir(MODELS_DIR, { recursive: true });
  const BRAND_DIR = join(ROOT, 'assets', 'brand');
  const items = [];
  for (const [folder, relPrefix] of [[MODELS_DIR, 'assets/models'], [BRAND_DIR, 'assets/brand']]) {
    let entries = [];
    try { entries = await readdir(folder); } catch { entries = []; }
    for (const name of entries) {
      if (!name.toLowerCase().endsWith('.glb')) continue;
      const info = await stat(join(folder, name));
      items.push({
        name,
        path: `${relPrefix}/${name}`,
        size: info.size,
        updatedAt: info.mtime.toISOString()
      });
    }
  }
  return items.sort((a, b) => a.name.localeCompare(b.name));
}

function readRawBody(req, maxBytes = 80 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', chunk => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('Arquivo excede o limite de 80 MB.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function createViceServer(root = ROOT) {
  return createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');

      // API para listar modelos .glb salvos no projeto
      if (req.method === 'GET' && url.pathname === '/api/models') {
        const models = await listModels();
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ ok: true, models }));
        return;
      }

      // API para enviar um .glb direto pelo navegador e salvar em vice-game/assets/models/
      if (req.method === 'POST' && url.pathname === '/api/upload-glb') {
        const rawName = url.searchParams.get('name') || 'modelo.glb';
        const slot = url.searchParams.get('slot') || '';
        const finalName = sanitizeGlbName(rawName, slot);
        const buf = await readRawBody(req);

        // Valida assinatura binária glTF ('glTF' = 0x67 0x6c 0x54 0x46)
        if (buf.length < 12 || buf.subarray(0, 4).toString('ascii') !== 'glTF') {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ ok: false, error: 'O arquivo enviado não é um .glb binário válido (cabeçalho glTF ausente).' }));
          return;
        }

        await mkdir(MODELS_DIR, { recursive: true });
        const dest = join(MODELS_DIR, finalName);
        await writeFile(dest, buf);

        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({
          ok: true,
          name: finalName,
          path: `assets/models/${finalName}`,
          size: buf.length
        }));
        return;
      }

      const requested = decodeURIComponent(url.pathname);
      const relative = normalize(requested === '/' ? '/index.html' : requested).replace(/^([/\\])+/, '');
      if (relative.split(sep).includes('..')) throw new Error('forbidden');
      const file = join(root, relative);
      const info = await stat(file);
      const target = info.isDirectory() ? join(file, 'index.html') : file;
      const body = await readFile(target);
      res.writeHead(200, {
        'Content-Type': MIME[extname(target).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-store'
      });
      res.end(body);
    } catch (err) {
      if (req.url?.startsWith('/api/')) {
        res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ ok: false, error: err?.message || 'Erro interno' }));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404');
    }
  });
}

export async function startViceServer({ port = 0, host = '127.0.0.1' } = {}) {
  const server = createViceServer();
  await new Promise(resolve => server.listen(port, host, resolve));
  const address = server.address();
  return { server, url: `http://${host}:${address.port}` };
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const portArg = process.argv.indexOf('--port');
  const port = portArg > -1 ? Number(process.argv[portArg + 1]) : 8090;
  const hostArg = process.argv.indexOf('--host');
  const host = hostArg > -1 ? process.argv[hostArg + 1] : '0.0.0.0';
  const { url } = await startViceServer({ port, host });
  console.log(`VICE VI Mobile rodando em ${url}`);
}
