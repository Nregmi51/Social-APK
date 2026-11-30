import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  CloudCog,
  HelpCircle,
  LayoutGrid,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { CloudBackground } from './components/CloudBackground';
import { DashboardView } from './components/DashboardView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { QABankView } from './components/QABankView';
import { SyncOfflineView } from './components/SyncOfflineView';
import { UnitReaderView } from './components/UnitReaderView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  DEFAULT_SETTINGS,
  getAllProgress,
  getAllQAMastery,
  getSettings,
  getSyncMeta,
  hydrateSeedIfEmpty,
  resetOfflineCacheAndReseed,
  saveSettings,
  setLessonProgress,
  setQAMastery,
} from './lib/offlineDb';
import { syncWithGithub } from './lib/syncService';
import type {
  AppSettings,
  LessonProgress,
  QAMastery,
  SyncLogEntry,
  UnitDocument,
} from './types/study';

type ActiveTab = 'dashboard' | 'reader' | 'qa' | 'sync';

export default function App() {
  const isOnline = useOnlineStatus();
  const { isInstallable } = usePWAInstall();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [units, setUnits] = useState<UnitDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [progressMap, setProgressMap] = useState<Record<string, LessonProgress>>({});
  const [qaMasteryMap, setQAMasteryMap] = useState<Record<string, QAMastery>>({});
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [selectedUnitId, setSelectedUnitId] = useState<string>('unit-1');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [qaUnitFilter, setQaUnitFilter] = useState<string>('all');
  const [qaLessonFilter, setQaLessonFilter] = useState<number>(0);

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [lastCommitSha, setLastCommitSha] = useState<string | null>(null);
  const [lastCommitMessage, setLastCommitMessage] = useState<string | null>(null);
  const [syncLogs, setSyncLogs] = useState<SyncLogEntry[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 4000);
  }, []);

  // Apply Dark Mode class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.darkMode]);

  // Hydrate offline IndexedDB data on startup
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [loadedUnits, loadedProgress, loadedQA, loadedSettings, syncMeta] =
          await Promise.all([
            hydrateSeedIfEmpty(),
            getAllProgress(),
            getAllQAMastery(),
            getSettings(),
            getSyncMeta(),
          ]);
        if (!active) return;
        setUnits(loadedUnits);
        if (loadedUnits[0]) {
          setSelectedUnitId(loadedUnits[0].id);
        }
        setProgressMap(loadedProgress);
        setQAMasteryMap(loadedQA);
        setSettings(loadedSettings);
        setLastSyncAt(syncMeta.lastSyncAt);
        setLastCommitSha(syncMeta.lastCommitSha);
        setLastCommitMessage(syncMeta.lastCommitMessage);
        setSyncLogs(syncMeta.logs);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const runSync = useCallback(
    async (forceFull = false, silent = false) => {
      if (isSyncing) return;
      setIsSyncing(true);
      try {
        const result = await syncWithGithub(settings.repoSlug, settings.branch, forceFull);
        setUnits(result.units);
        setLastSyncAt(result.logEntry.timestamp);
        if (result.commitSha) setLastCommitSha(result.commitSha);
        if (result.commitMessage) setLastCommitMessage(result.commitMessage);
        const meta = await getSyncMeta();
        setSyncLogs(meta.logs);

        if (result.updatedFiles.length > 0) {
          showToast(
            `Updated ${result.updatedFiles.length} note file${result.updatedFiles.length > 1 ? 's' : ''} from GitHub.`
          );
        } else if (!silent) {
          showToast('All study units are up to date.');
        }
      } catch (err) {
        if (!silent) {
          const msg = err instanceof Error ? err.message : 'GitHub sync failed';
          showToast(msg);
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [isSyncing, settings.repoSlug, settings.branch, showToast]
  );

  // Initial background sync + periodic auto-sync + online reconnect sync
  useEffect(() => {
    if (loading || !isOnline) return;

    const initialTimer = setTimeout(() => {
      runSync(false, true);
    }, 1500);

    let intervalTimer: ReturnType<typeof setInterval> | null = null;
    if (settings.syncIntervalMinutes > 0) {
      intervalTimer = setInterval(
        () => {
          if (navigator.onLine) {
            runSync(false, true);
          }
        },
        settings.syncIntervalMinutes * 60 * 1000
      );
    }

    const handleOnline = () => {
      runSync(false, true);
    };
    window.addEventListener('online', handleOnline);

    return () => {
      clearTimeout(initialTimer);
      if (intervalTimer) clearInterval(intervalTimer);
      window.removeEventListener('online', handleOnline);
    };
  }, [loading, isOnline, settings.syncIntervalMinutes, runSync]);

  const handleOpenUnit = useCallback(
    async (unitId: string, lessonId?: string) => {
      const targetUnit = units.find((u) => u.id === unitId) || units[0];
      if (!targetUnit) return;
      const targetLesson =
        (lessonId && targetUnit.lessons.find((l) => l.id === lessonId)) ||
        targetUnit.lessons[0];
      setSelectedUnitId(targetUnit.id);
      setSelectedLessonId(targetLesson ? targetLesson.id : null);
      setActiveTab('reader');

      if (targetLesson) {
        const nextProgress = await setLessonProgress(targetLesson.id, {
          lastVisitedAt: new Date().toISOString(),
        });
        setProgressMap(nextProgress);
      }
    },
    [units]
  );

  const handleSelectLesson = useCallback(async (lessonId: string) => {
    setSelectedLessonId(lessonId);
    const nextProgress = await setLessonProgress(lessonId, {
      lastVisitedAt: new Date().toISOString(),
    });
    setProgressMap(nextProgress);
  }, []);

  const handleToggleLessonComplete = useCallback(
    async (lessonId: string) => {
      const current = Boolean(progressMap[lessonId]?.completed);
      const next = await setLessonProgress(lessonId, {
        completed: !current,
        completedAt: !current ? new Date().toISOString() : undefined,
      });
      setProgressMap(next);
    },
    [progressMap]
  );

  const handleToggleLessonBookmark = useCallback(
    async (lessonId: string) => {
      const current = Boolean(progressMap[lessonId]?.bookmarked);
      const next = await setLessonProgress(lessonId, {
        bookmarked: !current,
      });
      setProgressMap(next);
    },
    [progressMap]
  );

  const handleToggleQAMastered = useCallback(
    async (qaId: string) => {
      const current = Boolean(qaMasteryMap[qaId]?.mastered);
      const next = await setQAMastery(qaId, {
        mastered: !current,
        lastReviewedAt: new Date().toISOString(),
      });
      setQAMasteryMap(next);
    },
    [qaMasteryMap]
  );

  const handleToggleQABookmark = useCallback(
    async (qaId: string) => {
      const current = Boolean(qaMasteryMap[qaId]?.bookmarked);
      const next = await setQAMastery(qaId, {
        bookmarked: !current,
      });
      setQAMasteryMap(next);
    },
    [qaMasteryMap]
  );

  const handleUpdateSettings = useCallback(async (next: AppSettings) => {
    setSettings(next);
    await saveSettings(next);
  }, []);

  const handleResetCache = useCallback(async () => {
    const reseeded = await resetOfflineCacheAndReseed();
    setUnits(reseeded);
    showToast('Offline study cache rebuilt from baseline snapshot.');
  }, [showToast]);

  const handleOpenUnitQA = useCallback((unitId: string, lessonNumber = 0) => {
    setQaUnitFilter(unitId);
    setQaLessonFilter(lessonNumber);
    setActiveTab('qa');
  }, []);

  const mobileScreenTitle =
    activeTab === 'dashboard'
      ? 'Soc12 Study'
      : activeTab === 'reader'
        ? 'Lesson Reader'
        : activeTab === 'qa'
          ? 'Q&A Practice'
          : 'Sync & Offline';

  return (
    <div className="relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100">
      <CloudBackground />

      {/* Desktop Top Bar — Strictly 3 zones separated by gap-8 */}
      <header className="hidden md:flex sticky top-0 z-30 items-center justify-between gap-8 px-6 lg:px-10 h-16 border-b border-[#EFE7D6] dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2.5 text-lg font-display font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          <BrandLogo className="w-7 h-7 shrink-0" />
          <span>Soc12 Study</span>
        </button>

        <nav aria-label="Primary" className="flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'dashboard', label: 'Units' },
              { id: 'reader', label: 'Lessons' },
              { id: 'qa', label: 'Q&A Bank' },
              { id: 'sync', label: 'Sync & Offline' },
            ] as const
          ).map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#D80B6D] dark:border-[#F472B6] text-[#7A0B5B] dark:text-[#F472B6] font-semibold'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          {isInstallable ? (
            <PWAInstallButton variant="header" />
          ) : (
            <button
              type="button"
              disabled={isSyncing || !isOnline}
              onClick={() => runSync(false, false)}
              className="inline-flex items-center gap-2 rounded-lg bg-[#D80B6D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B8085C] transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 min-h-[40px]"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Syncing' : 'Sync GitHub'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Mobile Compact App Bar (<= 48px height to respect 15% sticky cap) */}
      <header className="md:hidden sticky top-0 z-30 flex items-center justify-between px-4 h-12 border-b border-[#EFE7D6] dark:border-slate-800 bg-white/92 dark:bg-slate-900/95 backdrop-blur-md pt-safe">
        <button
          type="button"
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2 min-w-0 min-h-[44px]"
        >
          <BrandLogo className="w-6 h-6 shrink-0" />
          <span className="font-display text-base font-bold text-slate-900 dark:text-white truncate">
            {mobileScreenTitle}
          </span>
        </button>

        <button
          type="button"
          disabled={isSyncing || !isOnline}
          onClick={() => runSync(false, false)}
          aria-label="Sync notes with GitHub"
          className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#7A0B5B] dark:text-[#F472B6] disabled:opacity-40"
        >
          {!isOnline ? (
            <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          ) : (
            <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
          )}
        </button>
      </header>

      {/* Main Content Container */}
      <div className="relative z-10 flex-1 w-full max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-10 py-6 pb-24 md:pb-12">
        {loading ? (
          <div className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading offline Class 12 study archive...
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <DashboardView
                units={units}
                progressMap={progressMap}
                qaMasteryMap={qaMasteryMap}
                isOnline={isOnline}
                lastSyncAt={lastSyncAt}
                onOpenUnit={handleOpenUnit}
                onOpenUnitQA={(unitId) => handleOpenUnitQA(unitId, 0)}
              />
            )}

            {activeTab === 'reader' && (
              <UnitReaderView
                units={units}
                selectedUnitId={selectedUnitId}
                selectedLessonId={selectedLessonId}
                progressMap={progressMap}
                fontSizeScale={settings.fontSizeScale}
                onSelectUnit={(unitId) => handleOpenUnit(unitId)}
                onSelectLesson={handleSelectLesson}
                onToggleComplete={handleToggleLessonComplete}
                onToggleBookmark={handleToggleLessonBookmark}
                onChangeFontSize={(scale) =>
                  handleUpdateSettings({ ...settings, fontSizeScale: scale })
                }
                onPracticeLessonQA={handleOpenUnitQA}
                onBackToDashboard={() => setActiveTab('dashboard')}
              />
            )}

            {activeTab === 'qa' && (
              <QABankView
                units={units}
                initialUnitId={qaUnitFilter}
                initialLessonNumber={qaLessonFilter}
                qaMasteryMap={qaMasteryMap}
                fontSizeScale={settings.fontSizeScale}
                onToggleMastered={handleToggleQAMastered}
                onToggleBookmark={handleToggleQABookmark}
              />
            )}

            {activeTab === 'sync' && (
              <SyncOfflineView
                units={units}
                settings={settings}
                isOnline={isOnline}
                isSyncing={isSyncing}
                lastSyncAt={lastSyncAt}
                lastCommitSha={lastCommitSha}
                lastCommitMessage={lastCommitMessage}
                syncLogs={syncLogs}
                onUpdateSettings={handleUpdateSettings}
                onSyncNow={(force) => runSync(force, false)}
                onResetCache={handleResetCache}
              />
            )}
          </>
        )}
      </div>

      {/* Desktop Quiet Footer */}
      <footer className="relative z-10 hidden md:block border-t border-[#EFE7D6] dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md">
        <div className="max-w-[1320px] mx-auto px-6 lg:px-10 py-5 flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Soc12 Study · Class 12 Social Studies & Life Skill Education</span>
          <span className="font-mono-num">
            Source: github.com/{settings.repoSlug} ({settings.branch})
          </span>
        </div>
      </footer>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-15 items-center">
          {(
            [
              { id: 'dashboard', label: 'Units', icon: LayoutGrid },
              { id: 'reader', label: 'Lessons', icon: BookOpen },
              { id: 'qa', label: 'Q&A', icon: HelpCircle },
              { id: 'sync', label: 'Offline', icon: CloudCog },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[48px] transition-colors ${
                  active
                    ? 'text-[#D80B6D] dark:text-[#F472B6]'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium mt-0.5 tracking-tight">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Non-intrusive Sync Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-900 dark:bg-slate-800 text-white px-4 py-2.5 text-xs font-medium shadow-lg max-w-xs"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
