import React, { useEffect, useState, useCallback } from 'react';
import {
  Lock,
  Unlock,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  Database,
  ShieldCheck,
  AlertCircle,
  Sparkles,
  Edit3,
  Save,
  X,
  Cloud,
} from 'lucide-react';
import { CandidateApplication, JobCategoryConfig } from '../../types';
import { auth, signInWithGooglePopup } from '../../firebase';
import {
  DEFAULT_CLOSED_MESSAGE,
  DEFAULT_JOB_CATEGORIES,
  fetchJobCategoriesFromDatabase,
  isFirestoreAdminConnected,
  saveAllJobCategoriesInDatabase,
  toggleJobCategoryInDatabase,
} from '../../utils/jobCategories';

interface JobCategoriesAdminProps {
  applications: CandidateApplication[];
  onUpdateFeedback?: (msg: string) => void;
}

export default function JobCategoriesAdmin({
  applications,
  onUpdateFeedback,
}: JobCategoriesAdminProps) {
  const [categories, setCategories] = useState<JobCategoryConfig[]>(DEFAULT_JOB_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [dbSource, setDbSource] = useState<'server' | 'firestore' | 'fallback-closed'>('server');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'ALL' | 'OPEN' | 'BLOCKED'>('ALL');
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [firestoreConnected, setFirestoreConnected] = useState<boolean>(() => isFirestoreAdminConnected());
  const [connectingCloud, setConnectingCloud] = useState(false);

  // Per-category custom closed message editing
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [draftMsg, setDraftMsg] = useState('');

  const showNotice = (type: 'success' | 'error', text: string) => {
    setBanner({ type, text });
    if (type === 'success' && onUpdateFeedback) {
      onUpdateFeedback(text);
    }
    setTimeout(() => {
      setBanner((prev) => (prev?.text === text ? null : prev));
    }, 4500);
  };

  const loadCategories = useCallback(async (showToast = false) => {
    setLoading(true);
    try {
      const result = await fetchJobCategoriesFromDatabase();
      setCategories(result.categories);
      setDbSource(result.source);
      setLastUpdated(result.updatedAt || '');
      // Auto-heal Server DB if Cloud Firestore holds a newer admin configuration (e.g. after server restart)
      if (result.source === 'firestore') {
        fetch('/api/careers/job-categories', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            categories: result.categories.map((c) => ({
              id: c.id,
              isOpen: Boolean(c.isOpen),
              closedMessage: c.closedMessage || DEFAULT_CLOSED_MESSAGE,
            })),
            updatedBy: 'Firestore Sync',
          }),
        }).catch(() => {});
      }
      if (showToast) {
        showNotice('success', 'Synced latest job category Allow/Block status from database.');
      }
    } catch {
      showNotice('error', 'Could not load job category status from database.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCategories(false);
    if (auth && typeof auth.onAuthStateChanged === 'function') {
      const unsub = auth.onAuthStateChanged(() => {
        setFirestoreConnected(isFirestoreAdminConnected());
      });
      return () => unsub();
    }
  }, [loadCategories]);

  const handleConnectFirestoreAdmin = async () => {
    setConnectingCloud(true);
    try {
      await signInWithGooglePopup();
      const connected = isFirestoreAdminConnected();
      setFirestoreConnected(connected);
      if (connected) {
        const res = await saveAllJobCategoriesInDatabase(categories, auth?.currentUser?.email || 'Admin Console');
        if (res.success) {
          setCategories(res.categories);
          setLastUpdated(new Date().toISOString());
          showNotice(
            'success',
            res.firestoreSynced
              ? 'Connected Google Admin & synced all job category toggles to Cloud Firestore.'
              : 'Google signed in. If Cloud Firestore rejected writes, verify this email is in the admin list.'
          );
        }
      }
    } catch (err: any) {
      showNotice('error', err?.message || 'Google Admin sign-in cancelled or failed.');
    } finally {
      setConnectingCloud(false);
    }
  };

  const handleToggle = async (category: JobCategoryConfig) => {
    const nextState = !category.isOpen;
    setSavingId(category.id);
    try {
      const res = await toggleJobCategoryInDatabase({
        id: category.id,
        isOpen: nextState,
        closedMessage: category.closedMessage,
        updatedBy: 'Admin Console',
      });
      if (!res.success) {
        showNotice('error', res.error || 'Failed to update category status.');
        return;
      }
      setCategories(res.categories);
      setLastUpdated(new Date().toISOString());
      setDbSource(res.firestoreSynced ? 'firestore' : 'server');
      showNotice(
        'success',
        `${category.name} is now ${nextState ? 'OPEN (accepting applications)' : 'BLOCKED (closed)'}${res.firestoreSynced ? ' — synced to Cloud Firestore & Server DB.' : ' — saved to Server DB.'}`
      );
    } catch {
      showNotice('error', 'Network error while updating category status in database.');
    } finally {
      setSavingId(null);
    }
  };

  const handleAllowOnlyThis = async (target: JobCategoryConfig) => {
    setBulkSaving(true);
    try {
      const nextList = categories.map((c) => ({
        ...c,
        isOpen: c.id === target.id,
      }));
      const res = await saveAllJobCategoriesInDatabase(nextList, 'Admin Console');
      if (!res.success) {
        showNotice('error', res.error || 'Failed to apply single-category lock.');
        return;
      }
      setCategories(res.categories);
      setLastUpdated(new Date().toISOString());
      showNotice(
        'success',
        `Enabled ONLY "${target.name}". All other ${nextList.length - 1} categories are now BLOCKED.`
      );
    } catch {
      showNotice('error', 'Network error while updating database.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleBulkSetAll = async (openAll: boolean) => {
    setBulkSaving(true);
    try {
      const nextList = categories.map((c) => ({
        ...c,
        isOpen: openAll,
      }));
      const res = await saveAllJobCategoriesInDatabase(nextList, 'Admin Console');
      if (!res.success) {
        showNotice('error', res.error || 'Failed to update all job categories.');
        return;
      }
      setCategories(res.categories);
      setLastUpdated(new Date().toISOString());
      showNotice(
        'success',
        openAll
          ? 'All job categories are now OPEN and accepting applications.'
          : 'All job categories are now BLOCKED. No applications will be accepted.'
      );
    } catch {
      showNotice('error', 'Network error while saving bulk status.');
    } finally {
      setBulkSaving(false);
    }
  };

  const handleSaveClosedMessage = async (category: JobCategoryConfig) => {
    setSavingId(category.id);
    try {
      const res = await toggleJobCategoryInDatabase({
        id: category.id,
        isOpen: category.isOpen,
        closedMessage: draftMsg.trim() || DEFAULT_CLOSED_MESSAGE,
        updatedBy: 'Admin Console',
      });
      if (!res.success) {
        showNotice('error', res.error || 'Failed to save custom closed message.');
        return;
      }
      setCategories(res.categories);
      setEditingMsgId(null);
      setDraftMsg('');
      setLastUpdated(new Date().toISOString());
      showNotice('success', `Saved closed notice message for "${category.name}".`);
    } catch {
      showNotice('error', 'Network error while saving custom message.');
    } finally {
      setSavingId(null);
    }
  };

  const getApplicantCountForCategory = (cat: JobCategoryConfig) => {
    return applications.filter((a) => {
      if (a.sectorId && a.sectorId === cat.id) return true;
      return String(a.sector || '').trim().toLowerCase() === cat.name.toLowerCase();
    }).length;
  };

  const openCount = categories.filter((c) => c.isOpen).length;
  const blockedCount = categories.length - openCount;

  const filteredCategories = categories.filter((cat) => {
    if (filterMode === 'OPEN' && !cat.isOpen) return false;
    if (filterMode === 'BLOCKED' && cat.isOpen) return false;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      cat.name.toLowerCase().includes(q) ||
      cat.role.toLowerCase().includes(q) ||
      cat.badge.toLowerCase().includes(q) ||
      cat.id.toLowerCase().includes(q)
    );
  });

  const formatTimestamp = (iso: string) => {
    if (!iso) return 'Not modified yet (all blocked by default)';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Summary KPIs */}
      <div className="bg-brand-dark/70 border border-white/10 rounded-2xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-brand-teal/15 border border-brand-teal/30 text-brand-teal text-[10px] font-mono font-bold uppercase tracking-wider">
                <Database className="w-3.5 h-3.5" />
                Database-Controlled Hiring Gate
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-mono font-bold uppercase border ${
                  dbSource === 'fallback-closed'
                    ? 'bg-rose-500/15 border-rose-500/30 text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                {dbSource === 'server'
                  ? 'Live Server DB Active'
                  : dbSource === 'firestore'
                  ? 'Cloud Firestore Synced'
                  : 'Offline Fail-Closed'}
              </span>
              {!firestoreConnected && (
                <button
                  type="button"
                  disabled={connectingCloud}
                  onClick={handleConnectFirestoreAdmin}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/15 text-gray-200 text-[10px] font-mono font-bold uppercase cursor-pointer disabled:opacity-50"
                >
                  <Cloud className="w-3.5 h-3.5 text-brand-teal" />
                  <span>{connectingCloud ? 'Connecting...' : 'Enable Firestore Cloud Sync'}</span>
                </button>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-display font-bold text-white">
              Job Category Allow / Block Control Panel
            </h2>
            <p className="text-xs sm:text-sm text-gray-400 max-w-2xl">
              Toggle which job categories are open for candidate applications. Only categories switched to{' '}
              <strong className="text-emerald-300">ALLOWED (OPEN)</strong> can be selected and submitted on the Careers page.
              All blocked categories are rejected both in the form and on the server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={bulkSaving || loading}
              onClick={() => handleBulkSetAll(false)}
              className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-200 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Block All</span>
            </button>
            <button
              type="button"
              disabled={bulkSaving || loading}
              onClick={() => handleBulkSetAll(true)}
              className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-200 font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <Unlock className="w-3.5 h-3.5" />
              <span>Allow All</span>
            </button>
            <button
              type="button"
              disabled={loading || bulkSaving}
              onClick={() => loadCategories(true)}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white font-mono text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-white/10">
          <div className="p-4 rounded-xl bg-black/30 border border-white/10 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-gray-400 block">Total Categories</span>
              <span className="text-2xl font-display font-black text-white">{categories.length}</span>
            </div>
            <Database className="w-6 h-6 text-gray-500" />
          </div>
          <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 block">Allowed / Open</span>
              <span className="text-2xl font-display font-black text-emerald-300">{openCount}</span>
            </div>
            <Unlock className="w-6 h-6 text-emerald-400" />
          </div>
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/25 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-300 block">Blocked / Closed</span>
              <span className="text-2xl font-display font-black text-rose-300">{blockedCount}</span>
            </div>
            <Lock className="w-6 h-6 text-rose-400" />
          </div>
        </div>

        <p className="text-[11px] font-mono text-gray-500">
          Last database update: <span className="text-gray-300">{formatTimestamp(lastUpdated)}</span>
        </p>
      </div>

      {/* Feedback Banner */}
      {banner && (
        <div
          className={`p-4 rounded-xl border font-mono text-xs flex items-center gap-2.5 ${
            banner.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-200'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span>{banner.text}</span>
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search job category, role title, or ID..."
            className="w-full bg-brand-dark/70 border border-white/15 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-brand-teal"
          />
        </div>
        <div className="flex items-center gap-1.5 bg-brand-dark/70 border border-white/10 p-1 rounded-xl shrink-0">
          {(['ALL', 'OPEN', 'BLOCKED'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setFilterMode(mode)}
              className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                filterMode === mode
                  ? mode === 'OPEN'
                    ? 'bg-emerald-500 text-brand-dark'
                    : mode === 'BLOCKED'
                    ? 'bg-rose-500 text-white'
                    : 'bg-brand-teal text-brand-dark'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {mode === 'ALL' ? `All (${categories.length})` : mode === 'OPEN' ? `Open (${openCount})` : `Blocked (${blockedCount})`}
            </button>
          ))}
        </div>
      </div>

      {/* Category Toggle List */}
      {loading ? (
        <div className="p-10 text-center bg-brand-dark/50 border border-white/10 rounded-2xl text-gray-400 font-mono text-xs flex items-center justify-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-brand-teal" />
          <span>Loading live job category controls from database...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredCategories.map((cat) => {
            const isSaving = savingId === cat.id || bulkSaving;
            const appCount = getApplicantCountForCategory(cat);
            const isEditingMsg = editingMsgId === cat.id;

            return (
              <div
                key={cat.id}
                className={`rounded-2xl border p-5 transition-all space-y-4 ${
                  cat.isOpen
                    ? 'bg-emerald-500/[0.06] border-emerald-500/40 shadow-lg shadow-emerald-950/20'
                    : 'bg-brand-dark/60 border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold uppercase border ${
                          cat.isOpen
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                        }`}
                      >
                        {cat.isOpen ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        {cat.isOpen ? 'OPEN • ACCEPTING' : 'BLOCKED • CLOSED'}
                      </span>
                      <span className="text-[10px] font-mono text-gray-400 bg-white/5 px-2 py-0.5 rounded-md border border-white/10">
                        {cat.isNonTechnical ? 'Creative / Business' : 'Technical / Engineering'}
                      </span>
                      <span className="text-[10px] font-mono text-gray-400">
                        {appCount} applicant{appCount === 1 ? '' : 's'}
                      </span>
                    </div>

                    <h3 className="text-base font-display font-bold text-white leading-snug pt-0.5">
                      {cat.name}
                    </h3>
                    <p className="text-xs text-gray-400 truncate">{cat.role}</p>
                  </div>

                  {/* Primary Allow / Block Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={cat.isOpen}
                    aria-label={`${cat.isOpen ? 'Block' : 'Allow'} applications for ${cat.name}`}
                    disabled={isSaving}
                    onClick={() => handleToggle(cat)}
                    className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full border transition-all cursor-pointer disabled:opacity-50 ${
                      cat.isOpen
                        ? 'bg-emerald-500 border-emerald-300/60'
                        : 'bg-rose-950/80 border-rose-500/50'
                    }`}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                        cat.isOpen ? 'translate-x-7' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Secondary Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleToggle(cat)}
                      className={`px-3 py-1.5 rounded-lg font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 ${
                        cat.isOpen
                          ? 'bg-rose-500/15 hover:bg-rose-500/25 text-rose-200 border border-rose-500/30'
                          : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 border border-emerald-500/40'
                      }`}
                    >
                      {savingId === cat.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : cat.isOpen ? (
                        <XCircle className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                      <span>{cat.isOpen ? 'Block Position' : 'Allow Applications'}</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => handleAllowOnlyThis(cat)}
                      className="px-3 py-1.5 rounded-lg bg-brand-teal/10 hover:bg-brand-teal/20 border border-brand-teal/30 text-brand-teal font-mono text-[11px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all cursor-pointer disabled:opacity-50"
                      title={`Enable only ${cat.name} and block all other categories`}
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Allow Only This</span>
                    </button>
                  </div>

                  {!isEditingMsg && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMsgId(cat.id);
                        setDraftMsg(cat.closedMessage || DEFAULT_CLOSED_MESSAGE);
                      }}
                      className="text-[11px] font-mono text-gray-400 hover:text-white inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3 h-3" />
                      <span>Closed Note</span>
                    </button>
                  )}
                </div>

                {/* Inline Closed Message Editor */}
                {isEditingMsg ? (
                  <div className="space-y-2 pt-2 border-t border-white/10">
                    <label className="text-[10px] font-mono uppercase tracking-wider text-gray-400 block">
                      Message Shown to Candidates When Blocked:
                    </label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={draftMsg}
                      onChange={(e) => setDraftMsg(e.target.value)}
                      className="w-full bg-black/50 border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-teal"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingMsgId(null);
                          setDraftMsg('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 font-mono text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3 h-3" /> Cancel
                      </button>
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveClosedMessage(cat)}
                        className="px-3 py-1.5 rounded-lg bg-brand-teal hover:bg-white text-brand-dark font-mono text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Save className="w-3 h-3" /> Save Note
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-[11px] text-gray-500 font-mono leading-relaxed">
                    <span className="text-gray-400">Closed notice:</span> {cat.closedMessage || DEFAULT_CLOSED_MESSAGE}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {!loading && filteredCategories.length === 0 && (
        <div className="p-8 text-center rounded-2xl bg-brand-dark/50 border border-white/10 text-gray-400 font-mono text-xs">
          No job categories match your current filter.
        </div>
      )}
    </div>
  );
}
