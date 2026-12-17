import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  getFirebaseDbInstance,
  handleFirestoreError,
  OperationType,
} from '../firebase';

// Constantes alignées sur firebase-blueprint.json & firestore.rules
export const CLIENT_LIMITS = {
  DISPLAY_NAME_MAX: 100,
  EMAIL_MAX: 160,
  PHONE_MAX: 40,
  COMPANY_MAX: 120,
  COUNTRY_CITY_MAX: 120,
  TICKET_SUBJECT_MIN: 3,
  TICKET_SUBJECT_MAX: 120,
  TICKET_MESSAGE_MIN: 10,
  TICKET_MESSAGE_MAX: 1500,
  LIST_QUERY_LIMIT: 50,
} as const;

export interface RenderClientWorkspace {
  uid: string;
  displayName: string;
  accountStatus: 'actif' | 'suspendu';
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientPrivateProfile {
  ownerId: string;
  email: string;
  phone: string;
  companyName: string;
  countryCity: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientSiteRecord {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  templateId:
    | 'boutique'
    | 'portfolio'
    | 'eglise'
    | 'entreprise'
    | 'restaurant'
    | 'ecole'
    | 'evenement';
  status: 'brouillon' | 'en_attente' | 'valide' | 'suspendu';
  customDomain: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientDomainRecord {
  id: string;
  ownerId: string;
  domainName: string;
  extension: string;
  status: 'en_attente' | 'actif' | 'expire' | 'suspendu';
  expiresAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientEmailRecord {
  id: string;
  ownerId: string;
  address: string;
  domainName: string;
  status: 'en_attente' | 'actif' | 'suspendu';
  expiresAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientOrderRecord {
  id: string;
  ownerId: string;
  serviceType: 'domaine' | 'email' | 'site' | 'hebergement' | 'pack';
  targetLabel: string;
  note: string;
  status: 'recue' | 'en_attente_de_paiement' | 'payee' | 'livree' | 'annulee';
  expiresAtIso: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientTicketRecord {
  id: string;
  ownerId: string;
  subject: string;
  category: 'domaine' | 'email' | 'site' | 'hebergement' | 'facturation' | 'autre';
  message: string;
  status: 'ouvert' | 'en_cours' | 'resolu';
  adminReply: string;
  createdAtIso: string;
  updatedAtIso: string;
}

export interface RenderClientBundle {
  workspace: RenderClientWorkspace;
  privateProfile: RenderClientPrivateProfile;
  sites: RenderClientSiteRecord[];
  domains: RenderClientDomainRecord[];
  emails: RenderClientEmailRecord[];
  orders: RenderClientOrderRecord[];
  tickets: RenderClientTicketRecord[];
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (value && typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return '';
}

function clampString(value: string, maxLen: number): string {
  return value.trim().slice(0, maxLen);
}

function generateValidId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export async function ensureAndLoadClientBundle(user: User): Promise<RenderClientBundle> {
  const db = getFirebaseDbInstance();
  if (!db) {
    throw new Error('Firestore non initialisé. Vérifiez la configuration Firebase.');
  }
  if (!user.emailVerified) {
    throw new Error(
      'Votre adresse e-mail Google doit être vérifiée pour accéder à un espace client isolé.'
    );
  }

  const uid = user.uid;
  const workspacePath = `render_clients/${uid}`;
  const privatePath = `render_clients/${uid}/private/profile`;

  let workspace: RenderClientWorkspace;
  try {
    const wsRef = doc(db, 'render_clients', uid);
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      const initialDisplayName = clampString(
        user.displayName || user.email?.split('@')[0] || 'Client Himara',
        CLIENT_LIMITS.DISPLAY_NAME_MAX
      );
      await setDoc(wsRef, {
        uid,
        displayName: initialDisplayName,
        accountStatus: 'actif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdSnap = await getDoc(wsRef);
      const data = createdSnap.data() ?? {};
      workspace = {
        uid,
        displayName: String(data.displayName || initialDisplayName),
        accountStatus: data.accountStatus === 'suspendu' ? 'suspendu' : 'actif',
        createdAtIso: timestampToIso(data.createdAt),
        updatedAtIso: timestampToIso(data.updatedAt),
      };
    } else {
      const data = wsSnap.data();
      workspace = {
        uid: String(data.uid || uid),
        displayName: String(data.displayName || 'Client Himara'),
        accountStatus: data.accountStatus === 'suspendu' ? 'suspendu' : 'actif',
        createdAtIso: timestampToIso(data.createdAt),
        updatedAtIso: timestampToIso(data.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, workspacePath);
  }

  let privateProfile: RenderClientPrivateProfile;
  try {
    const privRef = doc(db, 'render_clients', uid, 'private', 'profile');
    const privSnap = await getDoc(privRef);
    if (!privSnap.exists()) {
      const initialEmail = clampString(user.email || '', CLIENT_LIMITS.EMAIL_MAX);
      await setDoc(privRef, {
        ownerId: uid,
        email: initialEmail,
        phone: '',
        companyName: '',
        countryCity: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      const createdPriv = await getDoc(privRef);
      const d = createdPriv.data() ?? {};
      privateProfile = {
        ownerId: uid,
        email: String(d.email || initialEmail),
        phone: String(d.phone || ''),
        companyName: String(d.companyName || ''),
        countryCity: String(d.countryCity || ''),
        createdAtIso: timestampToIso(d.createdAt),
        updatedAtIso: timestampToIso(d.updatedAt),
      };
    } else {
      const d = privSnap.data();
      privateProfile = {
        ownerId: String(d.ownerId || uid),
        email: String(d.email || user.email || ''),
        phone: String(d.phone || ''),
        companyName: String(d.companyName || ''),
        countryCity: String(d.countryCity || ''),
        createdAtIso: timestampToIso(d.createdAt),
        updatedAtIso: timestampToIso(d.updatedAt),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  const [sites, domains, emails, orders, tickets] = await Promise.all([
    loadScopedSubcollection<RenderClientSiteRecord>(uid, 'sites', (id, d) => ({
      id,
      ownerId: String(d.ownerId || uid),
      name: String(d.name || ''),
      slug: String(d.slug || ''),
      templateId: (d.templateId as RenderClientSiteRecord['templateId']) || 'entreprise',
      status: (d.status as RenderClientSiteRecord['status']) || 'brouillon',
      customDomain: String(d.customDomain || ''),
      createdAtIso: timestampToIso(d.createdAt),
      updatedAtIso: timestampToIso(d.updatedAt),
    })),
    loadScopedSubcollection<RenderClientDomainRecord>(uid, 'domains', (id, d) => ({
      id,
      ownerId: String(d.ownerId || uid),
      domainName: String(d.domainName || ''),
      extension: String(d.extension || ''),
      status: (d.status as RenderClientDomainRecord['status']) || 'en_attente',
      expiresAtIso: String(d.expiresAtIso || ''),
      createdAtIso: timestampToIso(d.createdAt),
      updatedAtIso: timestampToIso(d.updatedAt),
    })),
    loadScopedSubcollection<RenderClientEmailRecord>(uid, 'emails', (id, d) => ({
      id,
      ownerId: String(d.ownerId || uid),
      address: String(d.address || ''),
      domainName: String(d.domainName || ''),
      status: (d.status as RenderClientEmailRecord['status']) || 'en_attente',
      expiresAtIso: String(d.expiresAtIso || ''),
      createdAtIso: timestampToIso(d.createdAt),
      updatedAtIso: timestampToIso(d.updatedAt),
    })),
    loadScopedSubcollection<RenderClientOrderRecord>(uid, 'orders', (id, d) => ({
      id,
      ownerId: String(d.ownerId || uid),
      serviceType: (d.serviceType as RenderClientOrderRecord['serviceType']) || 'domaine',
      targetLabel: String(d.targetLabel || ''),
      note: String(d.note || ''),
      status: (d.status as RenderClientOrderRecord['status']) || 'recue',
      expiresAtIso: String(d.expiresAtIso || ''),
      createdAtIso: timestampToIso(d.createdAt),
      updatedAtIso: timestampToIso(d.updatedAt),
    })),
    loadScopedSubcollection<RenderClientTicketRecord>(uid, 'tickets', (id, d) => ({
      id,
      ownerId: String(d.ownerId || uid),
      subject: String(d.subject || ''),
      category: (d.category as RenderClientTicketRecord['category']) || 'autre',
      message: String(d.message || ''),
      status: (d.status as RenderClientTicketRecord['status']) || 'ouvert',
      adminReply: String(d.adminReply || ''),
      createdAtIso: timestampToIso(d.createdAt),
      updatedAtIso: timestampToIso(d.updatedAt),
    })),
  ]);

  return {
    workspace,
    privateProfile,
    sites,
    domains,
    emails,
    orders,
    tickets,
  };
}

async function loadScopedSubcollection<T>(
  uid: string,
  subName: string,
  mapper: (id: string, data: Record<string, unknown>) => T
): Promise<T[]> {
  const db = getFirebaseDbInstance();
  if (!db) return [];
  const colPath = `render_clients/${uid}/${subName}`;
  try {
    const q = query(
      collection(db, 'render_clients', uid, subName),
      where('ownerId', '==', uid),
      limit(CLIENT_LIMITS.LIST_QUERY_LIMIT)
    );
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => mapper(docSnap.id, docSnap.data() as Record<string, unknown>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colPath);
  }
}

export async function updateClientProfile(
  uid: string,
  updates: {
    displayName: string;
    email: string;
    phone: string;
    companyName: string;
    countryCity: string;
  }
): Promise<void> {
  const db = getFirebaseDbInstance();
  if (!db) throw new Error('Firestore non initialisé.');

  const cleanDisplayName = clampString(updates.displayName, CLIENT_LIMITS.DISPLAY_NAME_MAX);
  if (!cleanDisplayName) {
    throw new Error('Le nom affiché ne peut pas être vide.');
  }

  const wsPath = `render_clients/${uid}`;
  try {
    await updateDoc(doc(db, 'render_clients', uid), {
      displayName: cleanDisplayName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, wsPath);
  }

  const privPath = `render_clients/${uid}/private/profile`;
  try {
    await updateDoc(doc(db, 'render_clients', uid, 'private', 'profile'), {
      email: clampString(updates.email, CLIENT_LIMITS.EMAIL_MAX),
      phone: clampString(updates.phone, CLIENT_LIMITS.PHONE_MAX),
      companyName: clampString(updates.companyName, CLIENT_LIMITS.COMPANY_MAX),
      countryCity: clampString(updates.countryCity, CLIENT_LIMITS.COUNTRY_CITY_MAX),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, privPath);
  }
}

export async function createClientSupportTicket(
  uid: string,
  input: {
    subject: string;
    category: RenderClientTicketRecord['category'];
    message: string;
  }
): Promise<RenderClientTicketRecord> {
  const db = getFirebaseDbInstance();
  if (!db) throw new Error('Firestore non initialisé.');

  const subject = clampString(input.subject, CLIENT_LIMITS.TICKET_SUBJECT_MAX);
  const message = clampString(input.message, CLIENT_LIMITS.TICKET_MESSAGE_MAX);

  if (subject.length < CLIENT_LIMITS.TICKET_SUBJECT_MIN) {
    throw new Error(
      `Le sujet doit contenir au moins ${CLIENT_LIMITS.TICKET_SUBJECT_MIN} caractères.`
    );
  }
  if (message.length < CLIENT_LIMITS.TICKET_MESSAGE_MIN) {
    throw new Error(
      `Le message doit contenir au moins ${CLIENT_LIMITS.TICKET_MESSAGE_MIN} caractères.`
    );
  }

  const ticketId = generateValidId('tkt');
  const ticketPath = `render_clients/${uid}/tickets/${ticketId}`;

  try {
    await setDoc(doc(db, 'render_clients', uid, 'tickets', ticketId), {
      ownerId: uid,
      subject,
      category: input.category,
      message,
      status: 'ouvert',
      adminReply: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const nowIso = new Date().toISOString();
    return {
      id: ticketId,
      ownerId: uid,
      subject,
      category: input.category,
      message,
      status: 'ouvert',
      adminReply: '',
      createdAtIso: nowIso,
      updatedAtIso: nowIso,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, ticketPath);
  }
}

export function downloadClientBackupJson(bundle: RenderClientBundle): void {
  const payload = {
    exportedAt: new Date().toISOString(),
    platform: 'Himara Render',
    clientUid: bundle.workspace.uid,
    bundle,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `himara-render-sauvegarde-${bundle.workspace.uid.slice(0, 8)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}
