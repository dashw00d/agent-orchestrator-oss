import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from 'rollup-plugin-visualizer'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

// https://vitejs.dev/config/
const HOME_DIR = os.homedir()
const DEFAULT_WORKSPACE = path.join(HOME_DIR, '.openclaw', 'workspace')

const PRIMARY_ROOT =
  process.env.OPENCLAW_WORKSPACE ||
  process.env.OPENCLAW_WORKSPACE_PATH ||
  DEFAULT_WORKSPACE

const ALLOWLIST = (process.env.OPENCLAW_WORKSPACE_ALLOWLIST || '')
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean)

function expandHome(inputPath: string): string {
  if (inputPath === '~') return HOME_DIR
  if (inputPath.startsWith('~/') || inputPath.startsWith('~\\')) {
    return path.join(HOME_DIR, inputPath.slice(2))
  }
  return inputPath
}

const WORKSPACE_ROOTS = [PRIMARY_ROOT, ...ALLOWLIST].map((root) => path.resolve(expandHome(root)))
const PRIMARY_ROOT_RESOLVED = WORKSPACE_ROOTS[0]

function isWithinRoot(targetPath: string, rootPath: string): boolean {
  if (targetPath === rootPath) return true
  const normalizedRoot = rootPath.endsWith(path.sep) ? rootPath : `${rootPath}${path.sep}`
  return targetPath.startsWith(normalizedRoot)
}

function resolveWorkspacePath(inputPath: string): string {
  const expanded = expandHome(inputPath)
  const candidate = path.isAbsolute(expanded)
    ? expanded
    : path.join(PRIMARY_ROOT_RESOLVED, expanded)
  const resolved = path.resolve(candidate)
  const allowed = WORKSPACE_ROOTS.some((root) => isWithinRoot(resolved, root))
  if (!allowed) {
    throw new Error('Path is outside the workspace allowlist')
  }
  return resolved
}

function readRequestBody(req: any): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = ''
    req.on('data', (chunk: Buffer) => {
      data += chunk.toString('utf8')
    })
    req.on('end', () => resolve(data))
    req.on('error', reject)
  })
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'workspace-api',
      configureServer(server) {
        server.middlewares.use(async (req, res, next) => {
          if (!req.url?.startsWith('/api/workspace/')) return next()
          try {
            const url = new URL(req.url, 'http://localhost')
            const pathname = url.pathname
            if (pathname === '/api/workspace/read' && req.method === 'GET') {
              const target = url.searchParams.get('path')
              if (!target) {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Missing path' }))
                return
              }
              const resolved = resolveWorkspacePath(target)
              const content = await fs.readFile(resolved, 'utf8')
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ content }))
              return
            }

            if (pathname === '/api/workspace/list' && req.method === 'GET') {
              const target = url.searchParams.get('dir') || '.'
              const resolved = resolveWorkspacePath(target)
              const entries = await fs.readdir(resolved, { withFileTypes: true })
              const files = entries.map((entry) => ({
                name: entry.name,
                path: path.join(resolved, entry.name),
                type: entry.isDirectory() ? 'directory' : 'file',
                isDirectory: entry.isDirectory(),
              }))
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ files }))
              return
            }

            if (pathname === '/api/workspace/write' && req.method === 'POST') {
              const raw = await readRequestBody(req)
              const payload = JSON.parse(raw || '{}') as { path?: string; content?: string }
              if (!payload.path || typeof payload.content !== 'string') {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Missing path or content' }))
                return
              }
              const resolved = resolveWorkspacePath(payload.path)
              await fs.mkdir(path.dirname(resolved), { recursive: true })
              await fs.writeFile(resolved, payload.content, 'utf8')
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: true }))
              return
            }

            if (pathname === '/api/workspace/browse-dirs' && req.method === 'GET') {
              const target = url.searchParams.get('path') || HOME_DIR
              const expanded = expandHome(target)
              const resolved = path.isAbsolute(expanded)
                ? path.resolve(expanded)
                : path.resolve(HOME_DIR, expanded)
              // Safety: only allow browsing under home directory
              if (!isWithinRoot(resolved, HOME_DIR)) {
                res.writeHead(403, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Can only browse under home directory' }))
                return
              }
              try {
                const entries = await fs.readdir(resolved, { withFileTypes: true })
                const dirs = entries
                  .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
                  .map((e) => ({ name: e.name, path: path.join(resolved, e.name) }))
                  .sort((a, b) => a.name.localeCompare(b.name))
                const parent = resolved === HOME_DIR ? HOME_DIR : path.dirname(resolved)
                res.writeHead(200, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ current: resolved, parent, dirs }))
              } catch (err: any) {
                const status = err?.code === 'ENOENT' ? 404 : err?.code === 'EACCES' ? 403 : 500
                res.writeHead(status, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: err?.message || 'Browse error' }))
              }
              return
            }

            if (pathname === '/api/workspace/scaffold-project' && req.method === 'POST') {
              const raw = await readRequestBody(req)
              const payload = JSON.parse(raw || '{}') as { projectId?: string; name?: string; workspacePath?: string }
              if (!payload.projectId) {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Missing projectId' }))
                return
              }
              const memoryDir = resolveWorkspacePath(`memory/projects/${payload.projectId}`)
              await fs.mkdir(memoryDir, { recursive: true })
              const brainPath = path.join(memoryDir, 'BRAIN.md')
              try {
                await fs.access(brainPath)
              } catch {
                const brainContent = `# ${payload.name || payload.projectId} — Architecture & Decisions\n\n## Stack\n*(Fill in: language, framework, key dependencies)*\n\n## Key Architecture\n*(Fill in: major patterns, data flow, deployment)*\n\n## File Structure\n*(Fill in: key directories and entry points)*\n\n## Known Issues\n*(Fill in: gotchas, tech debt, quirks)*\n\n---\n*Created: ${new Date().toISOString()}*\n`
                await fs.writeFile(brainPath, brainContent, 'utf8')
              }
              // Tag ChromaDB docs if workspace path provided
              let chromaTagged = 0
              if (payload.workspacePath) {
                try {
                  const chromaBase = 'http://localhost:8100/api/v2/tenants/default_tenant/databases/default_database/collections'
                  const collectionId = 'ce8e9f01-b5b2-4319-9556-59976c018e22'
                  const getResp = await fetch(`${chromaBase}/${collectionId}/get`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ limit: 2000, include: ['metadatas'] }),
                  })
                  if (getResp.ok) {
                    const docs = await getResp.json() as { ids: string[]; metadatas: Record<string, string>[] }
                    const toTag: string[] = []
                    const toTagMetas: Record<string, string>[] = []
                    for (let i = 0; i < docs.ids.length; i++) {
                      const file = docs.metadatas[i]?.file || ''
                      const existing = docs.metadatas[i]?.projectId || ''
                      if (file.includes(payload.workspacePath!) && existing !== payload.projectId) {
                        toTag.push(docs.ids[i])
                        toTagMetas.push({ ...docs.metadatas[i], projectId: payload.projectId })
                      }
                    }
                    for (let i = 0; i < toTag.length; i += 50) {
                      await fetch(`${chromaBase}/${collectionId}/update`, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ ids: toTag.slice(i, i + 50), metadatas: toTagMetas.slice(i, i + 50) }),
                      })
                    }
                    chromaTagged = toTag.length
                  }
                } catch { /* ChromaDB optional */ }
              }
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: true, memoryDir, brainCreated: true, chromaTagged }))
              return
            }

            if (pathname === '/api/workspace/delete' && req.method === 'POST') {
              const raw = await readRequestBody(req)
              const payload = JSON.parse(raw || '{}') as { path?: string }
              if (!payload.path) {
                res.writeHead(400, { 'Content-Type': 'application/json' })
                res.end(JSON.stringify({ error: 'Missing path' }))
                return
              }
              const resolved = resolveWorkspacePath(payload.path)
              await fs.unlink(resolved).catch((error: any) => {
                if (error?.code !== 'ENOENT') throw error
              })
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ ok: true }))
              return
            }

            res.writeHead(404, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: 'Not found' }))
          } catch (error: any) {
            const status = error?.code === 'ENOENT' ? 404 : 500
            res.writeHead(status, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ error: error?.message || 'Workspace API error' }))
          }
        })
      },
    },
    visualizer({
      filename: './dist/stats.html',
      open: false,
      gzipSize: true,
      brotliSize: true,
    }),
  ],
  server: {
    port: 5173,
    strictPort: false,
    fs: {
      // Allow serving files from project root (for .md files)
      allow: ['..']
    },
    proxy: {
      // Proxy Gateway API requests to avoid CORS issues in development
      '/api/gateway': {
        target: 'http://127.0.0.1:18789',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gateway/, ''),
      }
    }
  },
  // Serve markdown and jsonl files as raw text
  assetsInclude: ['**/*.md', '**/*.jsonl'],
  build: {
    // Enable detailed bundle analysis
    rollupOptions: {
      output: {
        manualChunks: {
          // Split vendor code into separate chunk
          'react-vendor': ['react', 'react-dom'],
          'markdown-vendor': ['react-markdown', 'remark-gfm'],
        },
      },
    },
  },
})
