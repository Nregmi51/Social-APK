import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AppSettings,
  LessonProgress,
  QAMastery,
  SyncLogEntry,
  UnitDocument,
} from '../types/study';

interface Soc12DBSchema extends DBSchema {
  units: {
    key: string;
    value: UnitDocument;
  };
  progress: {
    key: string;
    value: LessonProgress & { lessonId: string };
  };
  qaMastery: {
    key: string;
    value: QAMastery & { qaId: string };
  };
  meta: {
    key: string;
    value: { key: string; value: unknown };
  };
}

const DB_NAME = 'soc12-study-offline-v1';
const DB_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  repoSlug: 'Nregmi51/Soc-Docx-12',
  branch: 'main',
  syncIntervalMinutes: 15,
  darkMode: false,
  fontSizeScale: 'md',
};

let dbPromise: Promise<IDBPDatabase<Soc12DBSchema>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<Soc12DBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('units')) {
          db.createObjectStore('units', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('progress')) {
          db.createObjectStore('progress', { keyPath: 'lessonId' });
        }
        if (!db.objectStoreNames.contains('qaMastery')) {
          db.createObjectStore('qaMastery', { keyPath: 'qaId' });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllUnits(): Promise<UnitDocument[]> {
  const db = await getDb();
  const units = await db.getAll('units');
  return units.sort((a, b) => a.unitNumber - b.unitNumber);
}

export async function saveUnit(unit: UnitDocument): Promise<void> {
  const db = await getDb();
  await db.put('units', unit);
}

export async function saveAllUnits(units: UnitDocument[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('units', 'readwrite');
  for (const unit of units) {
    await tx.store.put(unit);
  }
  await tx.done;
}

export async function deleteUnit(unitId: string): Promise<void> {
  const db = await getDb();
  await db.delete('units', unitId);
}

export async function getAllProgress(): Promise<Record<string, LessonProgress>> {
  const db = await getDb();
  const rows = await db.getAll('progress');
  const map: Record<string, LessonProgress> = {};
  for (const row of rows) {
    map[row.lessonId] = {
      completed: row.completed,
      completedAt: row.completedAt,
      lastVisitedAt: row.lastVisitedAt,
      bookmarked: row.bookmarked,
    };
  }
  return map;
}

export async function setLessonProgress(
  lessonId: string,
  patch: Partial<LessonProgress>
): Promise<Record<string, LessonProgress>> {
  const db = await getDb();
  const existing = await db.get('progress', lessonId);
  const next: LessonProgress & { lessonId: string } = {
    lessonId,
    completed: existing?.completed ?? false,
    completedAt: existing?.completedAt,
    lastVisitedAt: existing?.lastVisitedAt,
    bookmarked: existing?.bookmarked ?? false,
    ...patch,
  };
  await db.put('progress', next);
  return getAllProgress();
}

export async function getAllQAMastery(): Promise<Record<string, QAMastery>> {
  const db = await getDb();
  const rows = await db.getAll('qaMastery');
  const map: Record<string, QAMastery> = {};
  for (const row of rows) {
    map[row.qaId] = {
      mastered: row.mastered,
      bookmarked: row.bookmarked,
      lastReviewedAt: row.lastReviewedAt,
    };
  }
  return map;
}

export async function setQAMastery(
  qaId: string,
  patch: Partial<QAMastery>
): Promise<Record<string, QAMastery>> {
  const db = await getDb();
  const existing = await db.get('qaMastery', qaId);
  const next: QAMastery & { qaId: string } = {
    qaId,
    mastered: existing?.mastered ?? false,
    bookmarked: existing?.bookmarked ?? false,
    lastReviewedAt: existing?.lastReviewedAt,
    ...patch,
  };
  await db.put('qaMastery', next);
  return getAllQAMastery();
}

export async function getSettings(): Promise<AppSettings> {
  const db = await getDb();
  const row = await db.get('meta', 'settings');
  return { ...DEFAULT_SETTINGS, ...((row?.value as Partial<AppSettings>) || {}) };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('meta', { key: 'settings', value: settings });
}

export async function getSyncMeta(): Promise<{
  lastSyncAt: string | null;
  lastCommitSha: string | null;
  lastCommitMessage: string | null;
  logs: SyncLogEntry[];
}> {
  const db = await getDb();
  const [lastSync, lastCommit, lastMsg, logs] = await Promise.all([
    db.get('meta', 'lastSyncAt'),
    db.get('meta', 'lastCommitSha'),
    db.get('meta', 'lastCommitMessage'),
    db.get('meta', 'syncLogs'),
  ]);
  return {
    lastSyncAt: (lastSync?.value as string) || null,
    lastCommitSha: (lastCommit?.value as string) || null,
    lastCommitMessage: (lastMsg?.value as string) || null,
    logs: (logs?.value as SyncLogEntry[]) || [],
  };
}

export async function recordSyncLog(
  entry: SyncLogEntry,
  commitSha?: string | null,
  commitMessage?: string | null
): Promise<SyncLogEntry[]> {
  const db = await getDb();
  const existing = ((await db.get('meta', 'syncLogs'))?.value as SyncLogEntry[]) || [];
  const nextLogs = [entry, ...existing].slice(0, 15);
  await db.put('meta', { key: 'syncLogs', value: nextLogs });
  await db.put('meta', { key: 'lastSyncAt', value: entry.timestamp });
  if (commitSha) {
    await db.put('meta', { key: 'lastCommitSha', value: commitSha });
  }
  if (commitMessage) {
    await db.put('meta', { key: 'lastCommitMessage', value: commitMessage });
  }
  return nextLogs;
}

export async function hydrateSeedIfEmpty(): Promise<UnitDocument[]> {
  const current = await getAllUnits();
  if (current.length > 0) return current;

  try {
    const resp = await fetch('/seed-units.json');
    if (resp.ok) {
      const data = (await resp.json()) as { units?: UnitDocument[] };
      if (Array.isArray(data.units) && data.units.length > 0) {
        await saveAllUnits(data.units);
        return data.units.sort((a, b) => a.unitNumber - b.unitNumber);
      }
    }
  } catch {
    // Ignore if seed fetch fails offline before cache
  }
  return [];
}

export async function resetOfflineCacheAndReseed(): Promise<UnitDocument[]> {
  const db = await getDb();
  await db.clear('units');
  return hydrateSeedIfEmpty();
}
