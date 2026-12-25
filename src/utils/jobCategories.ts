import { JobCategoryConfig } from '../types';
import { auth, db } from '../firebase';
import { collection, doc, getDocs, limit, onSnapshot, query, serverTimestamp, setDoc, where } from 'firebase/firestore';

export const DEFAULT_CLOSED_MESSAGE =
  'Applications for this position are currently closed. Please check back later or apply to an open position.';

/**
 * Authoritative list of all S-CODERS hiring job categories.
 * By default, EVERY category starts BLOCKED (`isOpen: false`) so that only
 * categories explicitly enabled by an Admin in the database accept applications.
 */
export const DEFAULT_JOB_CATEGORIES: JobCategoryConfig[] = [
  {
    id: 'ai_engineering',
    name: 'AI & Automation Engineering',
    role: 'AI Agent & LLM Workflow Engineer',
    badge: 'High Priority Hiring',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'frontend_engineering',
    name: 'Frontend Engineering',
    role: 'Frontend Software Engineer (React / Next.js)',
    badge: 'Immediate Opening',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'backend_systems',
    name: 'Backend & AI Systems',
    role: 'Backend Systems Engineer (Node.js / Python)',
    badge: 'Core Platform',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'fullstack_web',
    name: 'Full-Stack Web Development',
    role: 'Full-Stack Software Engineer (React / Node.js)',
    badge: 'Active Hiring',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'mobile_apps',
    name: 'Mobile App Development',
    role: 'React Native Cross-Platform Developer',
    badge: 'Active Hiring',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'video_editing',
    name: 'Video Editing & Content Creation',
    role: 'Video Editor & Content Creator',
    badge: 'Media & Creator Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'content_writing',
    name: 'Content Writing & Creation',
    role: 'Content Creator & Writer',
    badge: 'Content & Creator Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'digital_marketing',
    name: 'Digital Marketing',
    role: 'Digital Marketing Specialist',
    badge: 'Growth Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'startup_business',
    name: 'Startup & Business',
    role: 'Business Development & Startup Associate',
    badge: 'Strategy Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'event_management',
    name: 'Event Management',
    role: 'Event Coordinator & Community Lead',
    badge: 'Events Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'ui_ux_design',
    name: 'UI/UX & Product Design',
    role: 'Lead UI/UX Designer & Product Architect',
    badge: 'Design Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'devops_cloud',
    name: 'DevOps & Cloud Systems',
    role: 'DevOps & Backend Pipeline Engineer',
    badge: 'Infrastructure',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'qa_testing',
    name: 'QA & Software Testing',
    role: 'QA Automation Engineer',
    badge: 'Quality Track',
    isNonTechnical: false,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
  {
    id: 'workshops_community',
    name: 'Tech Workshops & Community Growth',
    role: 'Developer Evangelist & Workshop Coordinator',
    badge: 'Growth Track',
    isNonTechnical: true,
    isOpen: false,
    closedMessage: DEFAULT_CLOSED_MESSAGE,
    updatedAt: '',
    updatedBy: 'system-default',
  },
];

export const JOB_CATEGORIES_EVENT = 'scoders_job_categories_updated';

function clip(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

/**
 * Merges incoming DB configs onto the canonical category list.
 * Unknown/missing categories default to CLOSED (`isOpen: false`).
 */
export function mergeJobCategories(incoming: Partial<JobCategoryConfig>[] | null | undefined): JobCategoryConfig[] {
  const byId = new Map<string, Partial<JobCategoryConfig>>();
  const byName = new Map<string, Partial<JobCategoryConfig>>();
  if (Array.isArray(incoming)) {
    for (const item of incoming) {
      if (!item) continue;
      if (item.id) byId.set(String(item.id).trim(), item);
      if (item.name) byName.set(String(item.name).trim().toLowerCase(), item);
    }
  }
  return DEFAULT_JOB_CATEGORIES.map((base) => {
    const match = byId.get(base.id) || byName.get(base.name.toLowerCase());
    if (!match) return { ...base };
    return {
      ...base,
      isOpen: match.isOpen === true,
      closedMessage:
        typeof match.closedMessage === 'string' && match.closedMessage.trim()
          ? clip(match.closedMessage, 400)
          : base.closedMessage,
      updatedAt: typeof match.updatedAt === 'string' ? match.updatedAt : base.updatedAt,
      updatedBy: typeof match.updatedBy === 'string' ? match.updatedBy : base.updatedBy,
    };
  });
}

export function findCategoryConfig(
  categories: JobCategoryConfig[],
  idOrName?: string | null
): JobCategoryConfig | undefined {
  if (!idOrName) return undefined;
  const clean = String(idOrName).trim().toLowerCase();
  if (!clean) return undefined;
  return categories.find(
    (c) => c.id.toLowerCase() === clean || c.name.toLowerCase() === clean
  );
}

export function notifyJobCategoriesUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(JOB_CATEGORIES_EVENT));
  }
}

export function isFirestoreAdminConnected(): boolean {
  return Boolean(db && auth?.currentUser && auth.currentUser.emailVerified);
}

function getLatestUpdatedAt(categories: JobCategoryConfig[], fallback = ''): string {
  let latestMs = fallback ? Date.parse(fallback) : 0;
  let latestIso = Number.isFinite(latestMs) && latestMs > 0 ? fallback : '';
  for (const cat of categories) {
    if (!cat.updatedAt) continue;
    const ms = Date.parse(cat.updatedAt);
    if (Number.isFinite(ms) && ms > latestMs) {
      latestMs = ms;
      latestIso = cat.updatedAt;
    }
  }
  return latestIso;
}

function mapFirestoreDocsToCategories(docs: any[]): JobCategoryConfig[] {
  const mapped = docs.map((d) => {
    const raw = typeof d.data === 'function' ? d.data() || {} : d || {};
    return {
      ...raw,
      id: raw.id || d.id,
      updatedAt:
        raw.updatedAt && typeof raw.updatedAt.toDate === 'function'
          ? raw.updatedAt.toDate().toISOString()
          : typeof raw.updatedAt === 'string'
          ? raw.updatedAt
          : '',
    } as Partial<JobCategoryConfig>;
  });
  return mergeJobCategories(mapped);
}

function buildJobCategoriesQuery() {
  if (auth?.currentUser?.emailVerified) {
    return query(collection(db, 'jobCategories'), limit(50));
  }
  return query(collection(db, 'jobCategories'), where('isOpen', 'in', [true, false]), limit(50));
}

/**
 * Mirror a single category update to Cloud Firestore if an authenticated verified admin is active.
 * Non-blocking: backend database API remains authoritative for all unauthenticated candidates too.
 */
async function syncSingleCategoryToFirestore(category: JobCategoryConfig): Promise<boolean> {
  try {
    const user = auth?.currentUser;
    if (!db || !user || !user.emailVerified) return false;
    const ref = doc(db, 'jobCategories', category.id);
    await setDoc(ref, {
      id: category.id,
      name: clip(category.name, 120),
      role: clip(category.role, 160),
      badge: clip(category.badge, 80),
      isNonTechnical: Boolean(category.isNonTechnical),
      isOpen: Boolean(category.isOpen),
      closedMessage: clip(category.closedMessage || DEFAULT_CLOSED_MESSAGE, 400),
      updatedBy: clip(user.email || category.updatedBy || 'admin', 120),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    console.warn('Firestore jobCategory sync warning (server DB still active):', err);
    return false;
  }
}

/**
 * Fetch live job category Allow/Block status from both Server DB and Cloud Firestore.
 * Uses the source with the newest admin updatedAt timestamp so toggles persist even across
 * server restarts/redeploys. Always fails closed (`isOpen: false`) if unreachable.
 */
export async function fetchJobCategoriesFromDatabase(): Promise<{
  categories: JobCategoryConfig[];
  source: 'server' | 'firestore' | 'fallback-closed';
  updatedAt: string;
}> {
  let serverResult: { categories: JobCategoryConfig[]; updatedAt: string } | null = null;
  let firestoreResult: { categories: JobCategoryConfig[]; updatedAt: string } | null = null;

  const [serverFetch, firestoreFetch] = await Promise.allSettled([
    (async () => {
      const res = await fetch('/api/careers/job-categories', {
        cache: 'no-store',
        headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data && data.success && Array.isArray(data.categories)) {
        const merged = mergeJobCategories(data.categories);
        return {
          categories: merged,
          updatedAt: getLatestUpdatedAt(merged, typeof data.updatedAt === 'string' ? data.updatedAt : ''),
        };
      }
      return null;
    })(),
    (async () => {
      if (!db) return null;
      const snap = await getDocs(buildJobCategoriesQuery());
      if (snap.empty) return null;
      const merged = mapFirestoreDocsToCategories(snap.docs);
      return {
        categories: merged,
        updatedAt: getLatestUpdatedAt(merged),
      };
    })(),
  ]);

  if (serverFetch.status === 'fulfilled' && serverFetch.value) {
    serverResult = serverFetch.value;
  }
  if (firestoreFetch.status === 'fulfilled' && firestoreFetch.value) {
    firestoreResult = firestoreFetch.value;
  }

  if (firestoreResult && serverResult) {
    const fsMs = firestoreResult.updatedAt ? Date.parse(firestoreResult.updatedAt) : 0;
    const srvMs = serverResult.updatedAt ? Date.parse(serverResult.updatedAt) : 0;
    if (fsMs > srvMs) {
      return {
        categories: firestoreResult.categories,
        source: 'firestore',
        updatedAt: firestoreResult.updatedAt,
      };
    }
    return {
      categories: serverResult.categories,
      source: 'server',
      updatedAt: serverResult.updatedAt,
    };
  }

  if (firestoreResult) {
    return {
      categories: firestoreResult.categories,
      source: 'firestore',
      updatedAt: firestoreResult.updatedAt,
    };
  }

  if (serverResult) {
    return {
      categories: serverResult.categories,
      source: 'server',
      updatedAt: serverResult.updatedAt,
    };
  }

  // Fail-closed safety default (never accidentally expose blocked categories)
  return {
    categories: DEFAULT_JOB_CATEGORIES.map((c) => ({ ...c, isOpen: false })),
    source: 'fallback-closed',
    updatedAt: '',
  };
}

/**
 * Subscribe to real-time job category Allow/Block updates in Cloud Firestore.
 * Gracefully no-ops if Firestore is unavailable or denies unauthenticated list access.
 */
export function subscribeJobCategoriesFromFirestore(
  onUpdate: (categories: JobCategoryConfig[], updatedAt: string) => void
): () => void {
  if (!db) return () => {};
  try {
    return onSnapshot(
      buildJobCategoriesQuery(),
      (snap) => {
        if (snap.empty) return;
        const merged = mapFirestoreDocsToCategories(snap.docs);
        onUpdate(merged, getLatestUpdatedAt(merged));
      },
      (err) => {
        console.warn('Job categories live listener notice:', err?.message || err);
      }
    );
  } catch (err) {
    console.warn('Job categories live listener unavailable:', err);
    return () => {};
  }
}

export async function toggleJobCategoryInDatabase(params: {
  id: string;
  isOpen: boolean;
  closedMessage?: string;
  updatedBy?: string;
}): Promise<{
  success: boolean;
  categories: JobCategoryConfig[];
  firestoreSynced?: boolean;
  error?: string;
}> {
  const res = await fetch('/api/careers/job-categories/toggle', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: params.id,
      isOpen: params.isOpen,
      closedMessage: params.closedMessage,
      updatedBy: params.updatedBy || 'Admin Console',
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      categories: [],
      error: data?.error || 'Failed to update job category status in database.',
    };
  }
  const merged = mergeJobCategories(data.categories);
  const updatedCat = merged.find((c) => c.id === params.id);
  const firestoreSynced = updatedCat ? await syncSingleCategoryToFirestore(updatedCat) : false;
  notifyJobCategoriesUpdated();
  return { success: true, categories: merged, firestoreSynced };
}

export async function saveAllJobCategoriesInDatabase(
  categories: JobCategoryConfig[],
  updatedBy = 'Admin Console'
): Promise<{
  success: boolean;
  categories: JobCategoryConfig[];
  firestoreSynced?: boolean;
  error?: string;
}> {
  const res = await fetch('/api/careers/job-categories', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      categories: categories.map((c) => ({
        id: c.id,
        isOpen: Boolean(c.isOpen),
        closedMessage: clip(c.closedMessage || DEFAULT_CLOSED_MESSAGE, 400),
      })),
      updatedBy,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    return {
      success: false,
      categories: [],
      error: data?.error || 'Failed to save job category configurations.',
    };
  }
  const merged = mergeJobCategories(data.categories);
  // Best-effort Firestore mirror when signed in as verified admin
  let firestoreSynced = false;
  if (auth?.currentUser?.emailVerified) {
    const results = await Promise.all(merged.map((c) => syncSingleCategoryToFirestore(c)));
    firestoreSynced = results.every(Boolean);
  }
  notifyJobCategoriesUpdated();
  return { success: true, categories: merged, firestoreSynced };
}
