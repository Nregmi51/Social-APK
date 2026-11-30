import { parseDocxUnit, parseMarkdownUnit } from './docxParser';
import {
  deleteUnit,
  getAllUnits,
  recordSyncLog,
  saveUnit,
} from './offlineDb';
import type { SyncLogEntry, UnitDocument } from '../types/study';

interface RemoteTreeResponse {
  resolvedRepo: string;
  branch: string;
  htmlUrl: string;
  pushedAt: string;
  latestCommit: { sha: string; message: string; date: string } | null;
  files: Array<{ path: string; type: string; sha: string; size?: number }>;
}

export interface SyncResult {
  units: UnitDocument[];
  updatedFiles: string[];
  resolvedRepo: string;
  commitSha: string | null;
  commitMessage: string | null;
  logEntry: SyncLogEntry;
}

async function fetchTree(repoSlug: string, branch: string, force: boolean): Promise<RemoteTreeResponse> {
  try {
    const url = `/api/github/tree?repo=${encodeURIComponent(repoSlug)}&branch=${encodeURIComponent(branch)}&force=${force ? '1' : '0'}`;
    const resp = await fetch(url);
    if (resp.ok) {
      return (await resp.json()) as RemoteTreeResponse;
    }
  } catch {
    // Fallback directly to GitHub API if server proxy unavailable (e.g., purely offline/cached shell)
  }

  const normalized = repoSlug
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, '')
    .replace(/^(www\.)?github\.com\//i, '')
    .replace(/\.git$/i, '');

  const candidates = [normalized];
  if (normalized.toLowerCase() === 'nregmi/soc-docx-12') {
    candidates.push('Nregmi51/Soc-Docx-12');
  }

  for (const cand of candidates) {
    const treeResp = await fetch(
      `https://api.github.com/repos/${cand}/git/trees/${encodeURIComponent(branch || 'main')}?recursive=1`
    );
    if (!treeResp.ok) continue;
    const data = (await treeResp.json()) as {
      sha: string;
      tree: Array<{ path: string; type: string; sha: string; size?: number }>;
    };
    return {
      resolvedRepo: cand,
      branch: branch || 'main',
      htmlUrl: `https://github.com/${cand}`,
      pushedAt: new Date().toISOString(),
      latestCommit: null,
      files: data.tree.filter(
        (f) => f.type === 'blob' && /\.(docx|md|txt)$/i.test(f.path) && !f.path.includes('~$')
      ),
    };
  }
  throw new Error(`Unable to reach GitHub repository (${repoSlug}).`);
}

async function fetchRawFile(repo: string, branch: string, filePath: string): Promise<ArrayBuffer> {
  try {
    const proxyUrl = `/api/github/raw?repo=${encodeURIComponent(repo)}&branch=${encodeURIComponent(branch)}&path=${encodeURIComponent(filePath)}`;
    const resp = await fetch(proxyUrl);
    if (resp.ok) {
      return await resp.arrayBuffer();
    }
  } catch {
    // Fallback to raw.githubusercontent.com directly
  }

  const directUrl = `https://raw.githubusercontent.com/${repo}/${encodeURIComponent(branch)}/${filePath
    .split('/')
    .map(encodeURIComponent)
    .join('/')}`;
  const directResp = await fetch(directUrl);
  if (!directResp.ok) {
    throw new Error(`Failed to download ${filePath} (${directResp.status})`);
  }
  return await directResp.arrayBuffer();
}

export async function syncWithGithub(
  repoSlug: string,
  branch: string,
  forceFull = false
): Promise<SyncResult> {
  const now = new Date().toISOString();

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    const units = await getAllUnits();
    const logEntry: SyncLogEntry = {
      timestamp: now,
      status: 'error',
      message: 'Offline mode active — reading from local device storage.',
    };
    return {
      units,
      updatedFiles: [],
      resolvedRepo: repoSlug,
      commitSha: null,
      commitMessage: null,
      logEntry,
    };
  }

  const tree = await fetchTree(repoSlug, branch, forceFull);
  const existingUnits = await getAllUnits();
  const byFileName = new Map(existingUnits.map((u) => [u.fileName, u]));
  const remoteFileNames = new Set(tree.files.map((f) => f.path));

  const updatedFiles: string[] = [];

  for (const remoteFile of tree.files) {
    const existing = byFileName.get(remoteFile.path);
    if (!forceFull && existing && existing.sha === remoteFile.sha) {
      continue;
    }

    const buffer = await fetchRawFile(tree.resolvedRepo, tree.branch, remoteFile.path);
    let parsed: UnitDocument;
    if (/\.docx$/i.test(remoteFile.path)) {
      parsed = await parseDocxUnit(
        buffer,
        remoteFile.path,
        remoteFile.sha,
        remoteFile.size || buffer.byteLength
      );
    } else {
      const text = new TextDecoder('utf-8').decode(buffer);
      parsed = parseMarkdownUnit(
        text,
        remoteFile.path,
        remoteFile.sha,
        remoteFile.size || buffer.byteLength
      );
    }
    await saveUnit(parsed);
    updatedFiles.push(remoteFile.path);
  }

  // Clean up units removed from repository
  for (const localUnit of existingUnits) {
    if (!remoteFileNames.has(localUnit.fileName) && tree.files.length > 0) {
      await deleteUnit(localUnit.id);
    }
  }

  const units = await getAllUnits();
  const logEntry: SyncLogEntry =
    updatedFiles.length > 0
      ? {
          timestamp: now,
          status: 'success',
          message: `Synced ${updatedFiles.length} updated file${updatedFiles.length > 1 ? 's' : ''} from ${tree.resolvedRepo}.`,
          updatedFiles,
        }
      : {
          timestamp: now,
          status: 'up-to-date',
          message: `All ${units.length} units are up to date with ${tree.resolvedRepo}.`,
        };

  await recordSyncLog(
    logEntry,
    tree.latestCommit?.sha ?? null,
    tree.latestCommit?.message ?? null
  );

  return {
    units,
    updatedFiles,
    resolvedRepo: tree.resolvedRepo,
    commitSha: tree.latestCommit?.sha ?? null,
    commitMessage: tree.latestCommit?.message ?? null,
    logEntry,
  };
}
