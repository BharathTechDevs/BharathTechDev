import { JobCategoryConfig } from '../types';
import { auth, db } from '../firebase';
import { collection, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore';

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
 * Fetch live job category Allow/Block status directly from the database.
 * Always fails closed (`isOpen: false`) if the database is unreachable.
 */
export async function fetchJobCategoriesFromDatabase(): Promise<{
  categories: JobCategoryConfig[];
  source: 'server' | 'firestore' | 'fallback-closed';
  updatedAt: string;
}> {
  // 1. Primary authoritative database API (works for all public candidates and admins)
  try {
    const res = await fetch('/api/careers/job-categories', {
      cache: 'no-store',
      headers: { Pragma: 'no-cache', 'Cache-Control': 'no-cache' },
    });
    if (res.ok) {
      const data = await res.json();
      if (data && data.success && Array.isArray(data.categories)) {
        const merged = mergeJobCategories(data.categories);
        return {
          categories: merged,
          source: 'server',
          updatedAt: data.updatedAt || new Date().toISOString(),
        };
      }
    }
  } catch (err) {
    console.warn('Job categories server fetch warning:', err);
  }

  // 2. Secondary fallback: Cloud Firestore public read (read-only)
  try {
    if (db) {
      const snap = await getDocs(collection(db, 'jobCategories'));
      if (!snap.empty) {
        const docs = snap.docs.map((d) => {
          const raw = d.data() || {};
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
        return {
          categories: mergeJobCategories(docs),
          source: 'firestore',
          updatedAt: new Date().toISOString(),
        };
      }
    }
  } catch (err) {
    console.warn('Job categories Firestore read warning:', err);
  }

  // 3. Fail-closed safety default (never accidentally expose blocked categories)
  return {
    categories: DEFAULT_JOB_CATEGORIES.map((c) => ({ ...c, isOpen: false })),
    source: 'fallback-closed',
    updatedAt: '',
  };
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
