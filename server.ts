import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT || 3000);

interface TreeCacheEntry {
  fetchedAt: number;
  payload: unknown;
}

const treeCache = new Map<string, TreeCacheEntry>();
const CACHE_TTL_MS = 60_000;

function normalizeRepoSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]}/${parts[1]}`;
  }
  return 'Nregmi51/Soc-Docx-12';
}

function getGithubHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'Soc12-Study-PWA',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  return headers;
}

async function fetchRepoTreeWithFallback(repoSlug: string, branch: string) {
  const candidates = [repoSlug];
  if (repoSlug.toLowerCase() === 'nregmi/soc-docx-12') {
    candidates.push('Nregmi51/Soc-Docx-12');
  }

  for (const candidate of candidates) {
    const [owner, repo] = candidate.split('/');
    if (!owner || !repo) continue;

    const repoUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const repoResp = await fetch(repoUrl, { headers: getGithubHeaders() });
    if (!repoResp.ok) {
      continue;
    }

    const repoInfo = (await repoResp.json()) as {
      full_name: string;
      default_branch: string;
      pushed_at: string;
      html_url: string;
    };
    const activeBranch = branch || repoInfo.default_branch || 'main';

    const treeUrl = `https://api.github.com/repos/${repoInfo.full_name}/git/trees/${encodeURIComponent(activeBranch)}?recursive=1`;
    const commitUrl = `https://api.github.com/repos/${repoInfo.full_name}/commits/${encodeURIComponent(activeBranch)}`;

    const [treeResp, commitResp] = await Promise.all([
      fetch(treeUrl, { headers: getGithubHeaders() }),
      fetch(commitUrl, { headers: getGithubHeaders() }),
    ]);

    if (!treeResp.ok) {
      throw new Error(`GitHub tree request failed (${treeResp.status})`);
    }

    const treeData = (await treeResp.json()) as {
      sha: string;
      tree: Array<{ path: string; type: string; sha: string; size?: number }>;
    };

    let latestCommit: { sha: string; message: string; date: string } | null = null;
    if (commitResp.ok) {
      const commitJson = (await commitResp.json()) as {
        sha: string;
        commit?: { message?: string; author?: { date?: string } };
      };
      latestCommit = {
        sha: commitJson.sha,
        message: commitJson.commit?.message || 'Repository updated',
        date: commitJson.commit?.author?.date || repoInfo.pushed_at,
      };
    }

    const files = (treeData.tree || []).filter(
      (item) =>
        item.type === 'blob' &&
        (/\.(docx|md|txt)$/i.test(item.path)) &&
        !path.basename(item.path).startsWith('~$')
    );

    return {
      resolvedRepo: repoInfo.full_name,
      branch: activeBranch,
      htmlUrl: repoInfo.html_url,
      pushedAt: repoInfo.pushed_at,
      latestCommit,
      files,
    };
  }

  throw new Error(`Repository "${repoSlug}" could not be found on GitHub.`);
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/github/tree', async (req: Request, res: Response) => {
    try {
      const rawRepo = typeof req.query.repo === 'string' ? req.query.repo : 'Nregmi51/Soc-Docx-12';
      const branch = typeof req.query.branch === 'string' ? req.query.branch.trim() : '';
      const force = req.query.force === '1';
      const repoSlug = normalizeRepoSlug(rawRepo);
      const cacheKey = `${repoSlug}@${branch || 'default'}`;

      const cached = treeCache.get(cacheKey);
      if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        res.json(cached.payload);
        return;
      }

      const payload = await fetchRepoTreeWithFallback(repoSlug, branch);
      treeCache.set(cacheKey, { fetchedAt: Date.now(), payload });
      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to reach GitHub API';
      res.status(502).json({ error: message });
    }
  });

  app.get('/api/github/raw', async (req: Request, res: Response) => {
    try {
      const rawRepo = typeof req.query.repo === 'string' ? req.query.repo : 'Nregmi51/Soc-Docx-12';
      const branch = typeof req.query.branch === 'string' && req.query.branch.trim() ? req.query.branch.trim() : 'main';
      const filePath = typeof req.query.path === 'string' ? req.query.path : '';
      if (!filePath || filePath.includes('..')) {
        res.status(400).json({ error: 'Invalid file path' });
        return;
      }

      const repoSlug = normalizeRepoSlug(rawRepo);
      const rawUrl = `https://raw.githubusercontent.com/${repoSlug}/${encodeURIComponent(branch)}/${filePath
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`;

      const upstream = await fetch(rawUrl, {
        headers: { 'User-Agent': 'Soc12-Study-PWA' },
      });
      if (!upstream.ok) {
        res.status(upstream.status).json({ error: `Failed to fetch file (${upstream.status})` });
        return;
      }

      const arrBuf = await upstream.arrayBuffer();
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.send(Buffer.from(arrBuf));
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to download file';
      res.status(502).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Soc12 Study server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
