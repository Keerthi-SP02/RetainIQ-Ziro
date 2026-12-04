import express from 'express';
import {spawn, type ChildProcess} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {createServer as createViteServer} from 'vite';

// Unified server always serves /api/* on the same origin via the Python proxy.
// Prevent container-injected localhost VITE_API_URL from hijacking client requests.
if (process.env.VITE_API_URL && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(process.env.VITE_API_URL)) {
  delete process.env.VITE_API_URL;
}

const PORT = Number(process.env.PORT || 3000);
const PYTHON_PORT = Number(process.env.PYTHON_PORT || 5001);
const PYTHON_BASE = `http://127.0.0.1:${PYTHON_PORT}`;

let pythonProc: ChildProcess | null = null;

function startPythonBackend(): ChildProcess {
  const pythonExecutable = process.platform === 'win32' ? 'python' : 'python3';
  const proc = spawn(pythonExecutable, ['backend/local_server.py'], {
    cwd: process.cwd(),
    env: {...process.env, PYTHON_PORT: String(PYTHON_PORT)},
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  proc.stdout?.on('data', (chunk) => {
    process.stdout.write(`[python] ${chunk}`);
  });
  proc.stderr?.on('data', (chunk) => {
    process.stderr.write(`[python] ${chunk}`);
  });
  proc.on('exit', (code) => {
    if (code !== 0 && code !== null) {
      console.error(`[python] exited with code ${code}`);
    }
  });
  return proc;
}

async function waitForPython(maxWaitMs = 10000): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < maxWaitMs) {
    try {
      const res = await fetch(`${PYTHON_BASE}/api/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error('Python backend did not become ready in time.');
}

async function startServer() {
  pythonProc = startPythonBackend();
  await waitForPython();

  const app = express();
  app.use(express.json({limit: '2mb'}));

  // Proxy all /api/* requests to the live Python 3 + SQLite engine
  app.use('/api', async (req, res) => {
    try {
      const targetUrl = `${PYTHON_BASE}${req.originalUrl}`;
      const headers: Record<string, string> = {};
      if (req.headers['content-type']) {
        headers['Content-Type'] = String(req.headers['content-type']);
      }
      const hasBody = !['GET', 'HEAD'].includes(req.method.toUpperCase());
      const upstream = await fetch(targetUrl, {
        method: req.method,
        headers,
        body: hasBody ? JSON.stringify(req.body ?? {}) : undefined,
      });

      res.status(upstream.status);
      const contentType = upstream.headers.get('content-type');
      const contentDisposition = upstream.headers.get('content-disposition');
      if (contentType) res.setHeader('Content-Type', contentType);
      if (contentDisposition) res.setHeader('Content-Disposition', contentDisposition);

      const arrayBuf = await upstream.arrayBuffer();
      res.send(Buffer.from(arrayBuf));
    } catch (err) {
      res.status(502).json({
        error: 'Unable to reach Python backend engine.',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProd) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`RetainIQ unified server listening on http://localhost:${PORT}`);
  });

  const shutdown = () => {
    if (pythonProc && !pythonProc.killed) {
      pythonProc.kill();
    }
    server.close(() => process.exit(0));
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start RetainIQ server:', err);
  if (pythonProc && !pythonProc.killed) {
    pythonProc.kill();
  }
  process.exit(1);
});
