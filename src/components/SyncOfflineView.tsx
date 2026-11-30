import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  GitBranch,
  Moon,
  RefreshCw,
  RotateCcw,
  Sun,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import type { AppSettings, SyncLogEntry, UnitDocument } from '../types/study';

interface SyncOfflineViewProps {
  units: UnitDocument[];
  settings: AppSettings;
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncAt: string | null;
  lastCommitSha: string | null;
  lastCommitMessage: string | null;
  syncLogs: SyncLogEntry[];
  onUpdateSettings: (next: AppSettings) => void;
  onSyncNow: (forceFull?: boolean) => Promise<void>;
  onResetCache: () => Promise<void>;
}

export const SyncOfflineView: React.FC<SyncOfflineViewProps> = ({
  units,
  settings,
  isOnline,
  isSyncing,
  lastSyncAt,
  lastCommitSha,
  lastCommitMessage,
  syncLogs,
  onUpdateSettings,
  onSyncNow,
  onResetCache,
}) => {
  const [repoInput, setRepoInput] = useState(settings.repoSlug);
  const [branchInput, setBranchInput] = useState(settings.branch);
  const [savedNotice, setSavedNotice] = useState(false);

  const totalBytes = units.reduce((sum, u) => sum + (u.sizeBytes || 0), 0);
  const totalMB = (totalBytes / (1024 * 1024)).toFixed(2);

  const handleSaveRepo = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSettings({
      ...settings,
      repoSlug: repoInput.trim() || 'Nregmi51/Soc-Docx-12',
      branch: branchInput.trim() || 'main',
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
          GitHub Sync & Offline Storage
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Configure automatic repository synchronization, manage offline device storage, and install the Android app.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: GitHub Auto-Sync Configuration */}
        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-6 space-y-5 shadow-xs">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  GitHub Repository Sync
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Detects newly added or modified .docx and .md files via SHA comparison.
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 text-xs font-medium shrink-0">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1.5 text-[#0EA96B] dark:text-emerald-400">
                    <Wifi className="w-3.5 h-3.5" />
                    Online
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                    <WifiOff className="w-3.5 h-3.5" />
                    Offline
                  </span>
                )}
              </div>
            </div>

            <form onSubmit={handleSaveRepo} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="repo-slug-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                  >
                    GitHub Repository (owner/repo or URL)
                  </label>
                  <input
                    id="repo-slug-input"
                    type="text"
                    value={repoInput}
                    onChange={(e) => setRepoInput(e.target.value)}
                    placeholder="Nregmi51/Soc-Docx-12"
                    className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="repo-branch-input"
                    className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                  >
                    Branch
                  </label>
                  <div className="relative">
                    <GitBranch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      id="repo-branch-input"
                      type="text"
                      value={branchInput}
                      onChange={(e) => setBranchInput(e.target.value)}
                      placeholder="main"
                      className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 pl-9 pr-3 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="sync-interval-select"
                  className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Automatic Background Sync Frequency
                </label>
                <select
                  id="sync-interval-select"
                  value={settings.syncIntervalMinutes}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      syncIntervalMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-3.5 py-2.5 text-sm text-slate-900 dark:text-white min-h-[44px]"
                >
                  <option value={5}>Every 5 minutes</option>
                  <option value={15}>Every 15 minutes (Recommended)</option>
                  <option value={30}>Every 30 minutes</option>
                  <option value={60}>Every 1 hour</option>
                  <option value={0}>Manual sync only</option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-[#F7EEDB] dark:hover:bg-slate-700 transition-colors min-h-[44px]"
                >
                  Save Settings
                </button>
                <button
                  type="button"
                  disabled={isSyncing || !isOnline}
                  onClick={() => onSyncNow(false)}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#D80B6D] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#B8085C] transition-colors disabled:opacity-50 min-h-[44px]"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  <span>{isSyncing ? 'Syncing GitHub...' : 'Sync Now'}</span>
                </button>
                <button
                  type="button"
                  disabled={isSyncing || !isOnline}
                  onClick={() => onSyncNow(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#EBE2CE] dark:border-slate-700 px-3.5 py-2.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-[#FCF8EE] dark:hover:bg-slate-800 transition-colors disabled:opacity-50 min-h-[44px]"
                >
                  <span>Force Re-parse All</span>
                </button>
                {savedNotice && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[#0EA96B] dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Saved
                  </span>
                )}
              </div>
            </form>

            {/* Latest Sync Summary */}
            <div className="pt-4 border-t border-[#EFE7D6] dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <div>
                Last checked:{' '}
                <span className="font-mono-num text-slate-800 dark:text-slate-200">
                  {lastSyncAt ? new Date(lastSyncAt).toLocaleString() : 'Using initial bundle'}
                </span>
              </div>
              {lastCommitSha && (
                <div>
                  Latest commit:{' '}
                  <span className="font-mono-num text-slate-800 dark:text-slate-200">
                    {lastCommitSha.slice(0, 7)}
                  </span>{' '}
                  — {lastCommitMessage}
                </div>
              )}
            </div>
          </section>

          {/* Recent Sync Activity */}
          <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-6 space-y-3 shadow-xs">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Sync Activity History
            </h2>
            {syncLogs.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No sync events recorded yet. Initial offline study pack is active.
              </p>
            ) : (
              <ul className="divide-y divide-[#F3ECE0] dark:divide-slate-800">
                {syncLogs.map((log, i) => (
                  <li key={i} className="py-2.5 space-y-1">
                    <div className="flex items-center justify-between gap-3 text-xs">
                      <span
                        className={`font-semibold ${
                          log.status === 'error'
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-[#7A0B5B] dark:text-[#F472B6]'
                        }`}
                      >
                        {log.message}
                      </span>
                      <span className="font-mono-num text-slate-400 shrink-0">
                        {new Date(log.timestamp).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    {log.updatedFiles && log.updatedFiles.length > 0 && (
                      <div className="text-[11px] font-mono-num text-slate-500 dark:text-slate-400">
                        Updated: {log.updatedFiles.join(', ')}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Android Install, Offline Storage & Appearance */}
        <div className="lg:col-span-5 space-y-6">
          {/* Android PWA Install */}
          <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-6 space-y-4 shadow-xs">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Android & Mobile App Install
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              Install Soc12 Study directly onto your Android home screen for full-screen reading and complete offline access without browser bars.
            </p>
            <PWAInstallButton variant="card" />
          </section>

          {/* Local IndexedDB Offline Cache */}
          <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="flex items-center gap-2.5">
              <Database className="w-5 h-5 text-[#7A0B5B] dark:text-[#F472B6]" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Offline Device Storage
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-[#EBE2CE] dark:border-slate-800 bg-[#FCF8EE] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Cached Units</div>
                <div className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {units.length}
                </div>
              </div>
              <div className="rounded-xl border border-[#EBE2CE] dark:border-slate-800 bg-[#FCF8EE] dark:bg-slate-800/60 p-3.5">
                <div className="text-xs text-slate-500 dark:text-slate-400">Source Docs Size</div>
                <div className="font-mono-num text-xl font-bold text-slate-900 dark:text-white mt-0.5">
                  {totalMB} MB
                </div>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400 max-h-44 overflow-y-auto pr-1">
              {units.map((u) => (
                <div key={u.id} className="flex items-center justify-between py-1">
                  <span className="truncate pr-2 text-slate-700 dark:text-slate-300">
                    {u.fileName}
                  </span>
                  <span className="font-mono-num shrink-0">
                    {u.lessons.length}L · {u.qas.length}Q
                  </span>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={onResetCache}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-[#EBE2CE] dark:border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#FCF8EE] dark:hover:bg-slate-800 transition-colors min-h-[44px]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Rebuild Local Study Cache</span>
            </button>
          </section>

          {/* Theme Preference */}
          <section className="rounded-2xl border border-[#EFE7D6] dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xs p-5 sm:p-6 flex items-center justify-between gap-4 shadow-xs">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Display Theme
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Daylight Paper and Night Study mode.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ ...settings, darkMode: !settings.darkMode })
              }
              className="inline-flex items-center gap-2 rounded-xl border border-[#EBE2CE] dark:border-slate-700 bg-[#FCF8EE] dark:bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-[#F7EEDB] dark:hover:bg-slate-700 transition-colors min-h-[44px] whitespace-nowrap shrink-0"
            >
              {settings.darkMode ? (
                <>
                  <Sun className="w-4 h-4 text-[#F2B729]" />
                  <span>Light Mode</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[#7A0B5B]" />
                  <span>Dark Mode</span>
                </>
              )}
            </button>
          </section>
        </div>
      </div>
    </div>
  );
};
