import http from 'node:http';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PROJECT_ROOT = process.cwd();
const DIST_DIR = path.resolve(process.env.DIST_DIR || path.join(PROJECT_ROOT, 'dist'));
const PORT = Number(process.env.PORT || 4173);
const GATEWAY_URL = process.env.OPENCLAW_GATEWAY_URL || 'http://127.0.0.1:18789';

const HOME_DIR = os.homedir();
const DEFAULT_WORKSPACE = path.join(HOME_DIR, '.openclaw', 'workspace');

const PRIMARY_ROOT = process.env.OPENCLAW_WORKSPACE ||
  process.env.OPENCLAW_WORKSPACE_PATH ||
  DEFAULT_WORKSPACE;

const ALLOWLIST = (process.env.OPENCLAW_WORKSPACE_ALLOWLIST || '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);

function expandHome(inputPath) {
  if (inputPath === '~') return HOME_DIR;
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(HOME_DIR, inputPath.slice(2));
  }
  return inputPath;
}

const WORKSPACE_ROOTS = [PRIMARY_ROOT, ...ALLOWLIST]
  .map((root) => path.resolve(expandHome(root)));

const PRIMARY_ROOT_RESOLVED = WORKSPACE_ROOTS[0];

function isWithinRoot(targetPath, rootPath) {
  if (targetPath === rootPath) return true;
  const normalizedRoot = rootPath.endsWith(path.sep) ? rootPath : `${rootPath}${path.sep}`;
  return targetPath.startsWith(normalizedRoot);
}

function resolveWorkspacePath(inputPath) {
  const expanded = expandHome(inputPath);
  const candidate = path.isAbsolute(expanded)
    ? expanded
    : path.join(PRIMARY_ROOT_RESOLVED, expanded);
  const resolved = path.resolve(candidate);
  const allowed = WORKSPACE_ROOTS.some((root) => isWithinRoot(resolved, root));
  if (!allowed) {
    throw new Error('Path is outside workspace allowlist');
  }
  return resolved;
}

function getContentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.html':
      return 'text/html';
    case '.js':
      return 'text/javascript';
    case '.css':
      return 'text/css';
    case '.json':
      return 'application/json';
    case '.svg':
      return 'image/svg+xml';
    case '.png':
      return 'image/png';
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg';
    case '.ico':
      return 'image/x-icon';
    case '.map':
      return 'application/json';
    case '.woff':
      return 'font/woff';
    case '.woff2':
      return 'font/woff2';
    case '.ttf':
      return 'font/ttf';
    default:
      return 'application/octet-stream';
  }
}

async function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk.toString('utf8');
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

async function handleWorkspaceApi(req, res, url) {
  try {
    if (url.pathname === '/api/workspace/read' && req.method === 'GET') {
      const target = url.searchParams.get('path');
      if (!target) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing path' }));
        return;
      }
      const resolved = resolveWorkspacePath(target);
      const content = await fs.readFile(resolved, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ content }));
      return;
    }

    if (url.pathname === '/api/workspace/list' && req.method === 'GET') {
      const target = url.searchParams.get('dir') || '';
      const resolved = resolveWorkspacePath(target || '.');
      const entries = await fs.readdir(resolved, { withFileTypes: true });
      const files = entries.map((entry) => ({
        name: entry.name,
        path: path.join(resolved, entry.name),
        type: entry.isDirectory() ? 'directory' : 'file',
        isDirectory: entry.isDirectory(),
      }));
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ files }));
      return;
    }

    if (url.pathname === '/api/workspace/write' && req.method === 'POST') {
      const raw = await readRequestBody(req);
      const payload = JSON.parse(raw || '{}');
      if (!payload.path || typeof payload.content !== 'string') {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing path or content' }));
        return;
      }
      const resolved = resolveWorkspacePath(payload.path);
      await fs.mkdir(path.dirname(resolved), { recursive: true });
      await fs.writeFile(resolved, payload.content, 'utf8');
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (url.pathname === '/api/workspace/browse-dirs' && req.method === 'GET') {
      const target = url.searchParams.get('path') || HOME_DIR;
      const expanded = expandHome(target);
      const resolved = path.isAbsolute(expanded)
        ? path.resolve(expanded)
        : path.resolve(HOME_DIR, expanded);
      if (!isWithinRoot(resolved, HOME_DIR)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Can only browse under home directory' }));
        return;
      }
      const entries = await fs.readdir(resolved, { withFileTypes: true });
      const dirs = entries
        .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
        .map((e) => ({ name: e.name, path: path.join(resolved, e.name) }))
        .sort((a, b) => a.name.localeCompare(b.name));
      const parent = resolved === HOME_DIR ? HOME_DIR : path.dirname(resolved);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ current: resolved, parent, dirs }));
      return;
    }

    if (url.pathname === '/api/workspace/scaffold-project' && req.method === 'POST') {
      const raw = await readRequestBody(req);
      const payload = JSON.parse(raw || '{}');
      if (!payload.projectId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing projectId' }));
        return;
      }
      const memoryDir = resolveWorkspacePath(`memory/projects/${payload.projectId}`);
      await fs.mkdir(memoryDir, { recursive: true });
      const brainPath = path.join(memoryDir, 'BRAIN.md');
      try {
        await fs.access(brainPath);
      } catch {
        const brainContent = `# ${payload.name || payload.projectId} — Architecture & Decisions\n\n## Stack\n*(Fill in: language, framework, key dependencies)*\n\n## Key Architecture\n*(Fill in: major patterns, data flow, deployment)*\n\n## File Structure\n*(Fill in: key directories and entry points)*\n\n## Known Issues\n*(Fill in: gotchas, tech debt, quirks)*\n\n---\n*Created: ${new Date().toISOString()}*\n`;
        await fs.writeFile(brainPath, brainContent, 'utf8');
      }
      let chromaTagged = 0;
      if (payload.workspacePath) {
        try {
          const chromaBase = 'http://localhost:8100/api/v2/tenants/default_tenant/databases/default_database/collections';
          const collectionId = 'ce8e9f01-b5b2-4319-9556-59976c018e22';
          const getResp = await fetch(`${chromaBase}/${collectionId}/get`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ limit: 2000, include: ['metadatas'] }),
          });
          if (getResp.ok) {
            const docs = await getResp.json();
            const toTag = [];
            const toTagMetas = [];
            for (let i = 0; i < docs.ids.length; i++) {
              const file = docs.metadatas[i]?.file || '';
              const existing = docs.metadatas[i]?.projectId || '';
              if (file.includes(payload.workspacePath) && existing !== payload.projectId) {
                toTag.push(docs.ids[i]);
                toTagMetas.push({ ...docs.metadatas[i], projectId: payload.projectId });
              }
            }
            for (let i = 0; i < toTag.length; i += 50) {
              await fetch(`${chromaBase}/${collectionId}/update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: toTag.slice(i, i + 50), metadatas: toTagMetas.slice(i, i + 50) }),
              });
            }
            chromaTagged = toTag.length;
          }
        } catch { /* ChromaDB optional */ }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, memoryDir, brainCreated: true, chromaTagged }));
      return;
    }

    if (url.pathname === '/api/workspace/delete' && req.method === 'POST') {
      const raw = await readRequestBody(req);
      const payload = JSON.parse(raw || '{}');
      if (!payload.path) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Missing path' }));
        return;
      }
      const resolved = resolveWorkspacePath(payload.path);
      await fs.unlink(resolved).catch((error) => {
        if (error?.code !== 'ENOENT') throw error;
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  } catch (error) {
    const status = error?.code === 'ENOENT' ? 404 : 500;
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error?.message || 'Workspace API error' }));
  }
}

async function handleGatewayProxy(req, res, url) {
  try {
    const method = req.method || 'GET';
    const suffix = url.pathname.replace(/^\/api\/gateway/, '') || '/';
    const targetUrl = new URL(`${suffix}${url.search}`, GATEWAY_URL);
    const headers = { ...req.headers };
    delete headers.host;

    const body = ['GET', 'HEAD'].includes(method) ? undefined : await readRequestBody(req);
    const response = await fetch(targetUrl, { method, headers, body });
    const contentType = response.headers.get('content-type') || 'application/json';
    const payload = Buffer.from(await response.arrayBuffer());

    res.writeHead(response.status, { 'Content-Type': contentType });
    res.end(payload);
  } catch (error) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: error?.message || 'Gateway proxy error' }));
  }
}

async function serveStatic(req, res, url) {
  let relativePath = decodeURIComponent(url.pathname);
  if (relativePath === '/') {
    relativePath = '/index.html';
  }
  const filePath = path.join(DIST_DIR, relativePath);
  try {
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      const indexPath = path.join(filePath, 'index.html');
      const indexContent = await fs.readFile(indexPath);
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(indexContent);
      return;
    }
    const content = await fs.readFile(filePath);
    res.writeHead(200, { 'Content-Type': getContentType(filePath) });
    res.end(content);
  } catch {
    try {
      const indexPath = path.join(DIST_DIR, 'index.html');
      const content = await fs.readFile(indexPath);
      res.writeHead(200, { 'Content-Type': 'text/html' });
      res.end(content);
    } catch (error) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
    }
  }
}

const server = http.createServer(async (req, res) => {
  if (!req.url) {
    res.writeHead(400, { 'Content-Type': 'text/plain' });
    res.end('Bad request');
    return;
  }
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (url.pathname.startsWith('/api/gateway/')) {
    await handleGatewayProxy(req, res, url);
    return;
  }
  if (url.pathname.startsWith('/api/workspace/')) {
    await handleWorkspaceApi(req, res, url);
    return;
  }
  await serveStatic(req, res, url);
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`Local server running at http://localhost:${PORT}`);
  // eslint-disable-next-line no-console
  console.log(`Workspace root: ${PRIMARY_ROOT_RESOLVED}`);
  // eslint-disable-next-line no-console
  console.log(`Gateway proxy: ${GATEWAY_URL}`);
});
