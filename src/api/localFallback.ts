import type {
  AutomationRule,
  FieldTask,
  GpsLog,
  NotificationItem,
  PayoutLedger,
  ProCategory,
  TaskPriority,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WorkerLocation,
  WorkerReview,
  WorkerShowcaseProfile,
} from '../types';
import { calculateDistanceMeters, clampNumber, clampText, sanitizeId } from '../utils/validation';

const DB_KEY = 'kaamproof_local_db_v1';
const BOOTSTRAP_ADMIN_EMAIL = 'arpitashukla878@gmail.com';

const SAMPLE_PANEL_BEFORE = '/src/assets/images/proof_panel_before_1795033968174.jpg';
const SAMPLE_PANEL_AFTER = '/src/assets/images/proof_panel_after_1795033969537.jpg';
const SAMPLE_SOLAR_BEFORE = '/src/assets/images/proof_solar_before_1795033969475.jpg';
const SAMPLE_SOLAR_AFTER = '/src/assets/images/proof_solar_after_1795033969437.jpg';

interface LocalAccount {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

interface LocalSession {
  token: string;
  uid: string;
  expiresAt: string;
}

interface LocalDatabase {
  accounts: Record<string, LocalAccount>;
  sessions: Record<string, LocalSession>;
  users: Record<string, UserProfile>;
  privateInfo: Record<string, UserPrivateInfo>;
  workerProfiles: Record<string, WorkerShowcaseProfile>;
  workerReviews: Record<string, WorkerReview>;
  tasks: Record<string, FieldTask>;
  workerLocations: Record<string, WorkerLocation>;
  gpsLogs: Record<string, GpsLog>;
  payouts: Record<string, PayoutLedger>;
  notifications: Record<string, NotificationItem>;
  automationRules: Record<string, AutomationRule>;
}

function randomHex(bytes: number): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Minimal deterministic fallback only if browser disables WebCrypto on plain HTTP
  let h1 = 0xdeadbeef ^ text.length;
  let h2 = 0x41c6ce57 ^ text.length;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

async function hashLocalPassword(password: string): Promise<string> {
  const salt = randomHex(12);
  const digest = await sha256Hex(`${salt}:${password}:kaamproof`);
  return `${salt}:${digest}`;
}

async function verifyLocalPassword(password: string, stored: string): Promise<boolean> {
  const [salt, expected] = stored.split(':');
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}:${password}:kaamproof`);
  if (actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 4);
  }
  return (name.trim().slice(0, 2).toUpperCase() || 'KP').slice(0, 4);
}

function isOpsRole(role?: UserRole): boolean {
  return role === 'admin' || role === 'supervisor';
}

function createSeedDb(): LocalDatabase {
  const nowIso = new Date().toISOString();
  const twoHoursAgoIso = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  const fourHoursAgoIso = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
  const yesterdayIso = new Date(Date.now() - 22 * 3600 * 1000).toISOString();

  const pros: WorkerShowcaseProfile[] = [
    {
      uid: 'pro_arjun_mehta',
      displayName: 'Arjun Mehta',
      initials: 'AM',
      category: 'Cooling',
      specialty: 'AC & Split Panel Service',
      area: 'Sushant Lok',
      bio: 'Clean, careful AC service & gas check with clear diagnosis and Before/After pressure proof.',
      hourlyRateInr: 650,
      rating: 4.9,
      reviewsCount: 128,
      available: true,
      verified: true,
      avatarBg: '#eb6a48',
      sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_neha_yadav',
      displayName: 'Neha Yadav',
      initials: 'NY',
      category: 'Home care',
      specialty: 'Deep Home Cleaning',
      area: 'Sector 56',
      bio: 'Thoughtful home & rooftop sanitization that leaves a photo checklist, not a guessing game.',
      hourlyRateInr: 420,
      rating: 4.8,
      reviewsCount: 94,
      available: true,
      verified: true,
      avatarBg: '#1d8a7e',
      sampleBeforeUrl: SAMPLE_SOLAR_BEFORE,
      sampleAfterUrl: SAMPLE_SOLAR_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_imran_khan',
      displayName: 'Imran Khan',
      initials: 'IK',
      category: 'Repairs',
      specialty: 'Plumbing & Pipe Leak',
      area: 'DLF Phase 3',
      bio: 'Straightforward plumbing repairs, concealed leak detection, and parts explained up front.',
      hourlyRateInr: 550,
      rating: 4.9,
      reviewsCount: 76,
      available: true,
      verified: true,
      avatarBg: '#7a776d',
      sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_priya_nair',
      displayName: 'Priya Nair',
      initials: 'PN',
      category: 'Moving',
      specialty: 'Solar & Shifting Care',
      area: 'CyberHub',
      bio: 'Careful rooftop panel maintenance and heavy appliance relocation with live GPS check-in.',
      hourlyRateInr: 520,
      rating: 4.9,
      reviewsCount: 112,
      available: true,
      verified: true,
      avatarBg: '#14261e',
      sampleBeforeUrl: SAMPLE_SOLAR_BEFORE,
      sampleAfterUrl: SAMPLE_SOLAR_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_vikram_sharma',
      displayName: 'Vikram Sharma',
      initials: 'VS',
      category: 'Repairs',
      specialty: 'Licensed Electrician',
      area: 'Golf Course Rd',
      bio: 'MCB panel balancing, inverter wiring, and circuit tracing with voltage & thermal photo proof.',
      hourlyRateInr: 600,
      rating: 4.9,
      reviewsCount: 142,
      available: true,
      verified: true,
      avatarBg: '#115e4d',
      sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_sunita_devi',
      displayName: 'Sunita Devi',
      initials: 'SD',
      category: 'Home care',
      specialty: 'Kitchen & Sofa Deep Clean',
      area: 'Palam Vihar',
      bio: 'Steam degreasing for chimneys, wardrobes, and upholstery with spotless After shots.',
      hourlyRateInr: 480,
      rating: 4.8,
      reviewsCount: 89,
      available: true,
      verified: true,
      avatarBg: '#c44d34',
      sampleBeforeUrl: SAMPLE_SOLAR_BEFORE,
      sampleAfterUrl: SAMPLE_SOLAR_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_rajesh_verma',
      displayName: 'Rajesh Verma',
      initials: 'RV',
      category: 'Repairs',
      specialty: 'Carpentry & Door Lock',
      area: 'South City 1',
      bio: 'Modular kitchen hinge alignment, smart lock fitting, and solid-wood door repairs.',
      hourlyRateInr: 500,
      rating: 4.7,
      reviewsCount: 63,
      available: true,
      verified: true,
      avatarBg: '#375a4d',
      sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_kavita_joshi',
      displayName: 'Kavita Joshi',
      initials: 'KJ',
      category: 'Cooling',
      specialty: 'RO Purifier & Fridge Care',
      area: 'Sohna Road',
      bio: 'TDS filter cartridge overhaul and compressor diagnostics with transparent spare-part tags.',
      hourlyRateInr: 580,
      rating: 4.9,
      reviewsCount: 105,
      available: true,
      verified: true,
      avatarBg: '#9a5430',
      sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    },
    {
      uid: 'pro_deepak_chauhan',
      displayName: 'Deepak Chauhan',
      initials: 'DC',
      category: 'Moving',
      specialty: 'Home Shifting & Wall Mount',
      area: 'MG Road',
      bio: 'Scratch-free TV mounting, bookshelf anchoring, and local flat shifting with arrival GPS.',
      hourlyRateInr: 460,
      rating: 4.8,
      reviewsCount: 71,
      available: false,
      verified: true,
      avatarBg: '#49554d',
      sampleBeforeUrl: SAMPLE_SOLAR_BEFORE,
      sampleAfterUrl: SAMPLE_SOLAR_AFTER,
      updatedAt: nowIso,
    },
  ];

  const workerProfiles: Record<string, WorkerShowcaseProfile> = {};
  for (const p of pros) workerProfiles[p.uid] = p;

  const reviews: WorkerReview[] = [
    {
      id: 'rev_demo_arjun_1',
      workerUid: 'pro_arjun_mehta',
      workerName: 'Arjun Mehta',
      authorUid: 'client_ananya_rao',
      authorName: 'Ananya Rao',
      rating: 5,
      workQualityTag: 'On-Time GPS & Clean Finish',
      comment:
        'Arrived within 15 minutes of GPS check-in. Showed clogged blower Before photo and spotless After coil cooling temperature.',
      createdAt: new Date(Date.now() - 86400 * 1000 * 2).toISOString(),
    },
    {
      id: 'rev_demo_neha_1',
      workerUid: 'pro_neha_yadav',
      workerName: 'Neha Yadav',
      authorUid: 'client_rohan_kapoor',
      authorName: 'Rohan Kapoor',
      rating: 5,
      workQualityTag: 'Spotless Photo Proof',
      comment:
        'Every corner of our terrace solar array and balcony drains was photographed before and after. Released escrow right away.',
      createdAt: new Date(Date.now() - 86400 * 1000 * 3).toISOString(),
    },
  ];
  const workerReviews: Record<string, WorkerReview> = {};
  for (const r of reviews) workerReviews[r.id] = r;

  return {
    accounts: {},
    sessions: {},
    users: {
      pro_arjun_mehta: {
        uid: 'pro_arjun_mehta',
        displayName: 'Arjun Mehta',
        role: 'worker',
        department: 'Cooling · AC repair',
        active: true,
        hourlyRateInr: 650,
        avatarColor: '#eb6a48',
        createdAt: yesterdayIso,
        updatedAt: nowIso,
      },
      pro_neha_yadav: {
        uid: 'pro_neha_yadav',
        displayName: 'Neha Yadav',
        role: 'worker',
        department: 'Home care · Cleaning',
        active: true,
        hourlyRateInr: 420,
        avatarColor: '#1d8a7e',
        createdAt: yesterdayIso,
        updatedAt: nowIso,
      },
    },
    privateInfo: {
      pro_arjun_mehta: {
        uid: 'pro_arjun_mehta',
        email: 'arjun.mehta@kaamproof.in',
        phone: '+91 98112 44019',
        upiId: 'arjun.mehta@okaxis',
        employeeCode: 'KP-1042',
        updatedAt: nowIso,
      },
      pro_neha_yadav: {
        uid: 'pro_neha_yadav',
        email: 'neha.yadav@kaamproof.in',
        phone: '+91 98731 82011',
        upiId: 'neha.yadav@okicici',
        employeeCode: 'KP-1088',
        updatedAt: nowIso,
      },
    },
    workerProfiles,
    workerReviews,
    tasks: {
      task_demo_panel_audit: {
        id: 'task_demo_panel_audit',
        title: 'Split AC & Distribution Panel Servicing',
        description:
          'Replace corroded circuit ties, label breakers A1-C5, clean condenser coils, and capture Before & After inspection proof.',
        category: 'Cooling',
        siteName: 'Sushant Lok Phase I',
        siteAddress: 'House 42, Block B, Sushant Lok, Gurugram',
        targetLat: 28.464,
        targetLng: 77.082,
        geofenceMeters: 250,
        assignedToUid: 'pro_arjun_mehta',
        assignedToName: 'Arjun Mehta',
        createdByUid: 'system_seed',
        priority: 'high',
        status: 'pending_verification',
        payoutInr: 1950,
        dueDate: nowIso.slice(0, 10),
        beforePhotoUrl: SAMPLE_PANEL_BEFORE,
        beforePhotoMeta: '28.46391, 77.08198 · 14m from site · hash:a91f4c22',
        beforeCapturedAt: fourHoursAgoIso,
        beforeLat: 28.46391,
        beforeLng: 77.08198,
        beforeDistanceMeters: 14,
        afterPhotoUrl: SAMPLE_PANEL_AFTER,
        afterPhotoMeta: '28.46402, 77.08203 · 6m from site · hash:f32e98b1',
        afterCapturedAt: twoHoursAgoIso,
        afterLat: 28.46402,
        afterLng: 77.08203,
        afterDistanceMeters: 6,
        workerNotes: 'All 24 breakers traced and cooling load tested cleanly.',
        durationMinutes: 118,
        createdAt: fourHoursAgoIso,
        updatedAt: twoHoursAgoIso,
      },
      task_demo_solar_clean: {
        id: 'task_demo_solar_clean',
        title: 'Rooftop Solar & Home Exterior Deep Clean',
        description: 'Deionized water wash on Array B strings 1-4.',
        category: 'Home care',
        siteName: 'CyberHub Rooftop Array B',
        siteAddress: 'DLF CyberCity Phase II, Gurugram',
        targetLat: 28.495,
        targetLng: 77.0894,
        geofenceMeters: 250,
        assignedToUid: 'pro_neha_yadav',
        assignedToName: 'Neha Yadav',
        createdByUid: 'system_seed',
        priority: 'medium',
        status: 'approved_paid',
        payoutInr: 1850,
        dueDate: yesterdayIso.slice(0, 10),
        beforePhotoUrl: SAMPLE_SOLAR_BEFORE,
        beforePhotoMeta: '28.49508, 77.08944 · 10m from site · hash:4d11ab09',
        beforeCapturedAt: yesterdayIso,
        beforeLat: 28.49508,
        beforeLng: 77.08944,
        beforeDistanceMeters: 10,
        afterPhotoUrl: SAMPLE_SOLAR_AFTER,
        afterPhotoMeta: '28.49502, 77.08948 · 8m from site · hash:88c21e7f',
        afterCapturedAt: fourHoursAgoIso,
        afterLat: 28.49502,
        afterLng: 77.08948,
        afterDistanceMeters: 8,
        reviewNotes: 'Clean surface clarity verified on both photos. Payout approved.',
        payoutTxRef: 'KP-PAY-9482A1',
        durationMinutes: 94,
        createdAt: yesterdayIso,
        updatedAt: twoHoursAgoIso,
      },
    },
    workerLocations: {
      pro_arjun_mehta: {
        uid: 'pro_arjun_mehta',
        displayName: 'Arjun Mehta',
        lat: 28.4638,
        lng: 77.0819,
        accuracyMeters: 11,
        activeTaskId: 'task_demo_panel_audit',
        activeSiteName: 'Sushant Lok Phase I, Block B',
        distanceToSiteMeters: 34,
        geofenceStatus: 'on_site',
        updatedAt: nowIso,
      },
    },
    gpsLogs: {},
    payouts: {
      pay_demo_solar_01: {
        id: 'pay_demo_solar_01',
        taskId: 'task_demo_solar_clean',
        taskTitle: 'Rooftop Solar & Home Exterior Deep Clean',
        workerUid: 'pro_neha_yadav',
        workerName: 'Neha Yadav',
        amountInr: 1850,
        txRef: 'KP-PAY-9482A1',
        approvedByUid: 'system_seed',
        status: 'released',
        createdAt: twoHoursAgoIso,
      },
    },
    notifications: {
      notif_demo_pending: {
        id: 'notif_demo_pending',
        recipientUid: 'ADMIN_BROADCAST',
        category: 'proof_submitted',
        title: 'Before/After Proof Ready for Audit',
        message: 'Arjun Mehta submitted Before & After photos for review.',
        taskId: 'task_demo_panel_audit',
        read: false,
        createdAt: twoHoursAgoIso,
      },
    },
    automationRules: {
      rule_proof_submit: {
        id: 'rule_proof_submit',
        name: 'Alert Admin When Before & After Photos Submitted',
        trigger: 'on_proof_submit',
        enabled: true,
        thresholdValue: 1,
        channel: 'in_app_admin',
        updatedByUid: 'system_seed',
        updatedAt: nowIso,
      },
      rule_geofence_breach: {
        id: 'rule_geofence_breach',
        name: 'Flag Out-of-Zone GPS Capture Beyond Geofence',
        trigger: 'on_geofence_breach',
        enabled: true,
        thresholdValue: 250,
        channel: 'in_app_admin',
        updatedByUid: 'system_seed',
        updatedAt: nowIso,
      },
    },
  };
}

function readDb(): LocalDatabase {
  try {
    const raw = window.localStorage.getItem(DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalDatabase>;
      const seed = createSeedDb();
      return {
        accounts: parsed.accounts ?? seed.accounts,
        sessions: parsed.sessions ?? seed.sessions,
        users: parsed.users ?? seed.users,
        privateInfo: parsed.privateInfo ?? seed.privateInfo,
        workerProfiles: parsed.workerProfiles ?? seed.workerProfiles,
        workerReviews: parsed.workerReviews ?? seed.workerReviews,
        tasks: parsed.tasks ?? seed.tasks,
        workerLocations: parsed.workerLocations ?? seed.workerLocations,
        gpsLogs: parsed.gpsLogs ?? seed.gpsLogs,
        payouts: parsed.payouts ?? seed.payouts,
        notifications: parsed.notifications ?? seed.notifications,
        automationRules: parsed.automationRules ?? seed.automationRules,
      };
    }
  } catch {
    // Fallback to fresh seed database
  }
  const seeded = createSeedDb();
  writeDb(seeded);
  return seeded;
}

function writeDb(db: LocalDatabase): void {
  try {
    window.localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore storage quota errors
  }
}

function httpError(status: number, message: string): Error {
  const err = new Error(message) as Error & { status?: number };
  err.status = status;
  return err;
}

function getSessionUser(db: LocalDatabase, token: string | null) {
  if (!token) return null;
  const session = db.sessions[token];
  if (!session || Date.parse(session.expiresAt) <= Date.now()) return null;
  const profile = db.users[session.uid];
  const account = db.accounts[session.uid];
  if (!profile || !profile.active) return null;
  return { uid: session.uid, profile, account, email: account?.email || db.privateInfo[session.uid]?.email || '' };
}

function addNotification(db: LocalDatabase, params: Omit<NotificationItem, 'id' | 'read' | 'createdAt'>): void {
  const id = sanitizeId(`notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
  db.notifications[id] = {
    ...params,
    id,
    read: false,
    createdAt: new Date().toISOString(),
  };
}

export async function handleLocalApiFallback<T>(
  path: string,
  method: string,
  body: unknown,
  token: string | null,
): Promise<T> {
  const db = readDb();
  const payload = (body ?? {}) as Record<string, unknown>;
  const nowIso = new Date().toISOString();

  if (path === '/api/public/showcase' && method === 'GET') {
    return {
      workerProfiles: Object.values(db.workerProfiles),
      workerReviews: Object.values(db.workerReviews),
    } as T;
  }

  if (path === '/api/auth/signup' && method === 'POST') {
    const email = String(payload.email ?? '').trim().toLowerCase();
    const password = String(payload.password ?? '');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw httpError(400, 'Please enter a valid email address (for example, name@gmail.com).');
    }
    if (password.length < 6) {
      throw httpError(400, 'Password must be at least 6 characters long.');
    }
    const existing = Object.values(db.accounts).find((a) => a.email === email);
    if (existing) {
      throw httpError(409, 'This email is already registered. Switch to Sign In and enter your password.');
    }
    const uid = sanitizeId(`usr_${Date.now().toString(36)}_${randomHex(3)}`);
    const isAdmin = email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
    const chosenType = payload.accountType === 'worker' ? 'worker' : 'customer';
    const role: UserRole = isAdmin ? 'admin' : chosenType;
    const cleanName = clampText(String(payload.displayName || email.split('@')[0] || 'KaamProof Member'), 100);
    const rate = isAdmin ? 850 : chosenType === 'customer' ? 0 : clampNumber(Number(payload.hourlyRateInr) || 450, 0, 100000);
    const category = (['Cooling', 'Home care', 'Repairs', 'Moving'].includes(String(payload.category))
      ? payload.category
      : 'Cooling') as ProCategory;
    const specialty = clampText(String(payload.specialty || 'Field Specialist'), 80);
    const area = clampText(String(payload.area || 'Gurugram'), 80);

    db.accounts[uid] = {
      uid,
      email,
      displayName: cleanName,
      passwordHash: await hashLocalPassword(password),
      createdAt: nowIso,
    };
    const profile: UserProfile = {
      uid,
      displayName: cleanName,
      role,
      department: isAdmin
        ? 'Operations Command'
        : chosenType === 'customer'
          ? area
          : `${category} · ${specialty}`,
      active: true,
      hourlyRateInr: rate,
      avatarColor: chosenType === 'customer' ? '#eb6a48' : '#1d8a7e',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.users[uid] = profile;
    const priv: UserPrivateInfo = {
      uid,
      email,
      phone: clampText(String(payload.phone || 'Not added'), 30),
      upiId: chosenType === 'customer' ? 'Customer Wallet / UPI' : clampText(String(payload.upiId || 'Not added'), 100),
      employeeCode: chosenType === 'customer' ? `CUST-${uid.slice(-4).toUpperCase()}` : `KP-${uid.slice(-4).toUpperCase()}`,
      emergencyContact: area,
      updatedAt: nowIso,
    };
    db.privateInfo[uid] = priv;

    if (!isAdmin && chosenType === 'worker') {
      db.workerProfiles[uid] = {
        uid,
        displayName: cleanName,
        initials: makeInitials(cleanName),
        category,
        specialty,
        area,
        bio: 'Verified KaamProof specialist capturing GPS check-ins and Before/After work photos.',
        hourlyRateInr: rate,
        rating: 4.9,
        reviewsCount: 1,
        available: true,
        verified: false,
        avatarBg: '#1d8a7e',
        sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
        sampleAfterUrl: SAMPLE_PANEL_AFTER,
        updatedAt: nowIso,
      };
    }

    const sessionToken = randomHex(24);
    db.sessions[sessionToken] = {
      token: sessionToken,
      uid,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
    };
    writeDb(db);
    return {
      token: sessionToken,
      user: { uid, email, displayName: cleanName, role },
      profile,
      privateInfo: priv,
    } as T;
  }

  if (path === '/api/auth/signin' && method === 'POST') {
    const email = String(payload.email ?? '').trim().toLowerCase();
    const password = String(payload.password ?? '');
    const account = Object.values(db.accounts).find((a) => a.email === email);
    if (!account || !(await verifyLocalPassword(password, account.passwordHash))) {
      throw httpError(401, 'Incorrect email or password. Please check your details or switch to Sign Up.');
    }
    const profile = db.users[account.uid];
    if (!profile || !profile.active) {
      throw httpError(403, 'This account has been disabled.');
    }
    if (email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()) profile.role = 'admin';
    const sessionToken = randomHex(24);
    db.sessions[sessionToken] = {
      token: sessionToken,
      uid: account.uid,
      expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14).toISOString(),
    };
    writeDb(db);
    return {
      token: sessionToken,
      user: { uid: account.uid, email, displayName: profile.displayName, role: profile.role },
      profile,
      privateInfo: db.privateInfo[account.uid] ?? null,
    } as T;
  }

  if (path === '/api/auth/signout' && method === 'POST') {
    if (token && db.sessions[token]) {
      delete db.sessions[token];
      writeDb(db);
    }
    return { ok: true } as T;
  }

  const sessionUser = getSessionUser(db, token);
  if (!sessionUser) {
    throw httpError(401, 'Please sign in to continue.');
  }
  const { uid, profile, email } = sessionUser;
  const ops = isOpsRole(profile.role);

  if (path === '/api/auth/me' && method === 'GET') {
    return {
      user: { uid, email, displayName: profile.displayName, role: profile.role },
      profile,
      privateInfo: db.privateInfo[uid] ?? null,
    } as T;
  }

  if (path === '/api/workspace' && method === 'GET') {
    const allTasks = Object.values(db.tasks);
    return {
      profile,
      privateInfo: db.privateInfo[uid] ?? null,
      users: ops ? Object.values(db.users) : [profile],
      tasks: ops ? allTasks : allTasks.filter((t) => t.assignedToUid === uid || t.createdByUid === uid),
      workerLocations: ops ? Object.values(db.workerLocations) : Object.values(db.workerLocations).filter((l) => l.uid === uid),
      gpsLogs: ops ? Object.values(db.gpsLogs) : Object.values(db.gpsLogs).filter((g) => g.uid === uid),
      payouts: ops ? Object.values(db.payouts) : Object.values(db.payouts).filter((p) => p.workerUid === uid),
      notifications: ops ? Object.values(db.notifications) : Object.values(db.notifications).filter((n) => n.recipientUid === uid),
      automationRules: Object.values(db.automationRules),
      workerProfiles: Object.values(db.workerProfiles),
      workerReviews: Object.values(db.workerReviews),
    } as T;
  }

  if (path === '/api/profile/role' && method === 'POST') {
    const targetType = payload.targetType;
    if ((targetType === 'customer' || targetType === 'worker') && (profile.role === 'customer' || profile.role === 'worker')) {
      profile.role = targetType;
      profile.updatedAt = nowIso;
      writeDb(db);
    }
    return { profile } as T;
  }

  if (path === '/api/profile/worker' && method === 'POST') {
    const cleanName = clampText(String(payload.displayName || profile.displayName), 100);
    const category = (['Cooling', 'Home care', 'Repairs', 'Moving'].includes(String(payload.category))
      ? payload.category
      : 'Cooling') as ProCategory;
    const specialty = clampText(String(payload.specialty || 'Field Specialist'), 80);
    const area = clampText(String(payload.area || 'Gurugram'), 80);
    const rate = clampNumber(Number(payload.hourlyRateInr) || profile.hourlyRateInr || 450, 0, 100000);
    profile.displayName = cleanName;
    if (profile.role === 'customer' || profile.role === 'worker') profile.role = 'worker';
    profile.department = `${category} · ${specialty}`;
    profile.hourlyRateInr = rate;
    profile.updatedAt = nowIso;
    db.privateInfo[uid] = {
      uid,
      email: clampText(String(payload.email || email), 200),
      phone: clampText(String(payload.phone || 'Not added'), 30),
      upiId: clampText(String(payload.upiId || 'Not added'), 100),
      employeeCode: clampText(String(payload.employeeCode || db.privateInfo[uid]?.employeeCode || `KP-${uid.slice(-4).toUpperCase()}`), 40),
      emergencyContact: clampText(String(payload.emergencyContact || ''), 120),
      updatedAt: nowIso,
    };
    const prevPro = db.workerProfiles[uid];
    db.workerProfiles[uid] = {
      uid,
      displayName: cleanName,
      initials: makeInitials(cleanName),
      category,
      specialty,
      area,
      bio: clampText(String(payload.bio || 'Verified KaamProof specialist.'), 320),
      hourlyRateInr: rate,
      rating: prevPro?.rating ?? 4.9,
      reviewsCount: prevPro?.reviewsCount ?? 1,
      available: Boolean(payload.available ?? true),
      verified: prevPro?.verified ?? false,
      avatarBg: prevPro?.avatarBg || '#1d8a7e',
      sampleBeforeUrl: prevPro?.sampleBeforeUrl || SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: prevPro?.sampleAfterUrl || SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    };
    writeDb(db);
    return { ok: true, profile } as T;
  }

  if (path === '/api/profile/customer' && method === 'POST') {
    profile.displayName = clampText(String(payload.displayName || profile.displayName), 100);
    if (profile.role === 'customer' || profile.role === 'worker') profile.role = 'customer';
    profile.department = clampText(String(payload.area || 'Gurugram'), 80);
    profile.updatedAt = nowIso;
    writeDb(db);
    return { ok: true, profile } as T;
  }

  if (path === '/api/reviews' && method === 'POST') {
    const id = sanitizeId(`rev_${Date.now()}_${randomHex(2)}`);
    db.workerReviews[id] = {
      id,
      workerUid: sanitizeId(String(payload.workerUid || '')),
      workerName: clampText(String(payload.workerName || 'Field Professional'), 100),
      authorUid: uid,
      authorName: profile.displayName,
      rating: clampNumber(Math.round(Number(payload.rating) || 5), 1, 5),
      workQualityTag: clampText(String(payload.workQualityTag || 'Verified Work'), 60),
      comment: clampText(String(payload.comment || ''), 500),
      createdAt: nowIso,
    };
    writeDb(db);
    return { id } as T;
  }

  if (path === '/api/tasks' && method === 'POST') {
    const id = sanitizeId(`task_${Date.now()}_${randomHex(2)}`);
    db.tasks[id] = {
      id,
      title: clampText(String(payload.title || 'Field Inspection Task'), 140),
      description: clampText(String(payload.description || ''), 1000),
      category: clampText(String(payload.category || 'Maintenance'), 60),
      siteName: clampText(String(payload.siteName || 'Assigned Site'), 120),
      siteAddress: clampText(String(payload.siteAddress || 'Gurugram'), 240),
      targetLat: clampNumber(Number(payload.targetLat) || 28.4595, -90, 90),
      targetLng: clampNumber(Number(payload.targetLng) || 77.0266, -180, 180),
      geofenceMeters: clampNumber(Number(payload.geofenceMeters) || 250, 25, 50000),
      assignedToUid: sanitizeId(String(payload.assignedToUid || uid)),
      assignedToName: clampText(String(payload.assignedToName || profile.displayName), 100),
      createdByUid: uid,
      priority: (['low', 'medium', 'high', 'urgent'].includes(String(payload.priority)) ? payload.priority : 'medium') as TaskPriority,
      status: 'assigned',
      payoutInr: clampNumber(Number(payload.payoutInr) || 500, 0, 1000000),
      dueDate: clampText(String(payload.dueDate || nowIso.slice(0, 10)), 40),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    writeDb(db);
    return { id } as T;
  }

  const taskDelete = path.match(/^\/api\/tasks\/([^/]+)$/);
  if (taskDelete && method === 'DELETE') {
    const taskId = decodeURIComponent(taskDelete[1]);
    delete db.tasks[taskId];
    writeDb(db);
    return { ok: true } as T;
  }

  const beforeMatch = path.match(/^\/api\/tasks\/([^/]+)\/before-proof$/);
  if (beforeMatch && method === 'POST') {
    const task = db.tasks[decodeURIComponent(beforeMatch[1])];
    if (!task) throw httpError(404, 'Task not found.');
    const coords = (payload.coords ?? {}) as { lat?: number; lng?: number; capturedAt?: string };
    const lat = clampNumber(coords.lat ?? task.targetLat, -90, 90);
    const lng = clampNumber(coords.lng ?? task.targetLng, -180, 180);
    const dist = calculateDistanceMeters(lat, lng, task.targetLat, task.targetLng);
    task.status = 'in_progress';
    task.beforePhotoUrl = String(payload.photoUrl || '');
    task.beforePhotoMeta = `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${dist}m from site · hash:${String(payload.sha256 || '').slice(0, 8)}`;
    task.beforeCapturedAt = coords.capturedAt || nowIso;
    task.beforeLat = lat;
    task.beforeLng = lng;
    task.beforeDistanceMeters = dist;
    task.updatedAt = nowIso;
    writeDb(db);
    return { ok: true, task } as T;
  }

  const afterMatch = path.match(/^\/api\/tasks\/([^/]+)\/after-proof$/);
  if (afterMatch && method === 'POST') {
    const task = db.tasks[decodeURIComponent(afterMatch[1])];
    if (!task) throw httpError(404, 'Task not found.');
    const coords = (payload.coords ?? {}) as { lat?: number; lng?: number; capturedAt?: string };
    const lat = clampNumber(coords.lat ?? task.targetLat, -90, 90);
    const lng = clampNumber(coords.lng ?? task.targetLng, -180, 180);
    const dist = calculateDistanceMeters(lat, lng, task.targetLat, task.targetLng);
    task.status = 'pending_verification';
    task.afterPhotoUrl = String(payload.photoUrl || '');
    task.afterPhotoMeta = `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${dist}m from site · hash:${String(payload.sha256 || '').slice(0, 8)}`;
    task.afterCapturedAt = coords.capturedAt || nowIso;
    task.afterLat = lat;
    task.afterLng = lng;
    task.afterDistanceMeters = dist;
    task.workerNotes = clampText(String(payload.workerNotes || ''), 600);
    task.updatedAt = nowIso;
    writeDb(db);
    return { ok: true, task } as T;
  }

  const payMatch = path.match(/^\/api\/tasks\/([^/]+)\/pay$/);
  if (payMatch && method === 'POST') {
    const task = db.tasks[decodeURIComponent(payMatch[1])];
    if (!task) throw httpError(404, 'Booking not found.');
    if (!ops && task.createdByUid !== uid) {
      throw httpError(403, 'Only the customer who booked this job can make this payment.');
    }
    const rawMethod = String(payload.method || 'upi');
    const payMethod = (
      rawMethod === 'card' || rawMethod === 'netbanking' || rawMethod === 'cash_on_proof'
        ? rawMethod
        : 'upi'
    ) as 'upi' | 'card' | 'netbanking' | 'cash_on_proof';
    const escrowFeeInr = payMethod === 'cash_on_proof' ? 0 : Math.round(task.payoutInr * 0.05);
    const paidAmountInr = task.payoutInr + escrowFeeInr;
    const txRef = `KP-ESC-${Date.now().toString(36).toUpperCase()}`;

    task.paymentStatus = 'escrow_paid';
    task.paymentMethod = payMethod;
    task.paymentTxRef = txRef;
    task.paymentMeta = clampText(String(payload.paymentMeta || payMethod.toUpperCase()), 120);
    task.paidAmountInr = paidAmountInr;
    task.escrowFeeInr = escrowFeeInr;
    task.paidAt = nowIso;
    task.updatedAt = nowIso;

    addNotification(db, {
      recipientUid: task.assignedToUid,
      category: 'payout_released',
      title: `Escrow Payment Secured · ₹${task.payoutInr}`,
      message: `${profile.displayName} secured payment (${txRef}) for "${task.title}".`,
      taskId: task.id,
    });
    writeDb(db);
    return { ok: true, txRef, paidAmountInr, escrowFeeInr, task } as T;
  }

  const approveMatch = path.match(/^\/api\/tasks\/([^/]+)\/approve$/);
  if (approveMatch && method === 'POST') {
    if (!ops) throw httpError(403, 'Admin access required.');
    const task = db.tasks[decodeURIComponent(approveMatch[1])];
    if (!task) throw httpError(404, 'Task not found.');
    const txRef = `KP-PAY-${Date.now().toString(36).toUpperCase()}`;
    task.status = 'approved_paid';
    task.paymentStatus = 'released';
    task.reviewNotes = clampText(String(payload.reviewNotes || 'Verified & released.'), 600);
    task.payoutTxRef = txRef;
    task.verifiedByUid = uid;
    task.verifiedAt = nowIso;
    task.updatedAt = nowIso;
    const payoutId = sanitizeId(`pay_${task.id}_${Date.now()}`);
    db.payouts[payoutId] = {
      id: payoutId,
      taskId: task.id,
      taskTitle: task.title,
      workerUid: task.assignedToUid,
      workerName: task.assignedToName,
      amountInr: task.payoutInr,
      txRef,
      approvedByUid: uid,
      status: 'released',
      createdAt: nowIso,
    };
    addNotification(db, {
      recipientUid: task.assignedToUid,
      category: 'payout_released',
      title: `Payment Released · ₹${task.payoutInr}`,
      message: `Approved Tx Ref: ${txRef}`,
      taskId: task.id,
    });
    writeDb(db);
    return { ok: true, txRef } as T;
  }

  const rejectMatch = path.match(/^\/api\/tasks\/([^/]+)\/reject$/);
  if (rejectMatch && method === 'POST') {
    if (!ops) throw httpError(403, 'Admin access required.');
    const task = db.tasks[decodeURIComponent(rejectMatch[1])];
    if (!task) throw httpError(404, 'Task not found.');
    task.status = 'rejected_reupload';
    task.reviewNotes = clampText(String(payload.reviewNotes || ''), 600);
    task.updatedAt = nowIso;
    writeDb(db);
    return { ok: true, task } as T;
  }

  if (path === '/api/gps/ping' && method === 'POST') {
    const coords = (payload.coords ?? {}) as { lat?: number; lng?: number; accuracyMeters?: number };
    const lat = clampNumber(coords.lat ?? 28.4595, -90, 90);
    const lng = clampNumber(coords.lng ?? 77.0266, -180, 180);
    const activeTask = payload.activeTaskId ? db.tasks[String(payload.activeTaskId)] : undefined;
    const dist = activeTask ? calculateDistanceMeters(lat, lng, activeTask.targetLat, activeTask.targetLng) : 0;
    const within = !activeTask || dist <= (activeTask.geofenceMeters || 250);
    db.workerLocations[uid] = {
      uid,
      displayName: profile.displayName,
      lat,
      lng,
      accuracyMeters: clampNumber(coords.accuracyMeters ?? 15, 0, 100000),
      ...(activeTask ? { activeTaskId: activeTask.id, activeSiteName: activeTask.siteName, distanceToSiteMeters: dist } : {}),
      geofenceStatus: !activeTask ? 'en_route' : within ? 'on_site' : 'out_of_zone',
      updatedAt: nowIso,
    };
    writeDb(db);
    return { distanceMeters: dist, withinGeofence: within } as T;
  }

  const notifMatch = path.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (notifMatch && method === 'POST') {
    const n = db.notifications[decodeURIComponent(notifMatch[1])];
    if (n) {
      n.read = true;
      writeDb(db);
    }
    return { ok: true } as T;
  }

  if (path === '/api/admin/workers/verify' && method === 'POST' && ops) {
    const pro = payload.pro as WorkerShowcaseProfile | undefined;
    if (pro?.uid && db.workerProfiles[pro.uid]) {
      db.workerProfiles[pro.uid].verified = Boolean(payload.verified);
      writeDb(db);
    }
    return { ok: true } as T;
  }

  if (path === '/api/admin/workers/availability' && method === 'POST' && ops) {
    const pro = payload.pro as WorkerShowcaseProfile | undefined;
    if (pro?.uid && db.workerProfiles[pro.uid]) {
      db.workerProfiles[pro.uid].available = Boolean(payload.available);
      writeDb(db);
    }
    return { ok: true } as T;
  }

  const privMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/private$/);
  if (privMatch && method === 'GET') {
    const targetUid = decodeURIComponent(privMatch[1]);
    if (!ops && targetUid !== uid) throw httpError(403, 'Forbidden');
    return { privateInfo: db.privateInfo[targetUid] ?? null } as T;
  }

  const roleMatch = path.match(/^\/api\/admin\/users\/([^/]+)\/role$/);
  if (roleMatch && method === 'POST' && profile.role === 'admin') {
    const target = db.users[decodeURIComponent(roleMatch[1])];
    if (target) {
      target.role = (payload.newRole as UserRole) || target.role;
      target.active = Boolean(payload.active ?? target.active);
      target.hourlyRateInr = clampNumber(Number(payload.hourlyRateInr) || target.hourlyRateInr, 0, 100000);
      target.department = clampText(String(payload.department || target.department), 80);
      target.updatedAt = nowIso;
      writeDb(db);
    }
    return { ok: true } as T;
  }

  if (path === '/api/admin/users/onboard' && method === 'POST' && profile.role === 'admin') {
    const newUid = sanitizeId(`emp_${Date.now().toString(36)}`);
    const name = clampText(String(payload.displayName || 'New Member'), 100);
    const r = (payload.role as UserRole) || 'worker';
    db.users[newUid] = {
      uid: newUid,
      displayName: name,
      role: r,
      department: clampText(String(payload.department || 'Field Maintenance'), 80),
      active: true,
      hourlyRateInr: r === 'customer' ? 0 : clampNumber(Number(payload.hourlyRateInr) || 450, 0, 100000),
      avatarColor: '#1d8a7e',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    writeDb(db);
    return { uid: newUid } as T;
  }

  const ruleMatch = path.match(/^\/api\/admin\/rules\/([^/]+)$/);
  if (ruleMatch && method === 'POST' && ops) {
    const id = decodeURIComponent(ruleMatch[1]);
    if (db.automationRules[id]) {
      db.automationRules[id].enabled = Boolean(payload.enabled);
      db.automationRules[id].thresholdValue = clampNumber(Number(payload.thresholdValue) || 0, 0, 100000);
      db.automationRules[id].updatedAt = nowIso;
      writeDb(db);
    }
    return { ok: true } as T;
  }

  if (path === '/api/admin/seed' && method === 'POST' && ops) {
    const seed = createSeedDb();
    for (const [k, v] of Object.entries(seed.workerProfiles)) if (!db.workerProfiles[k]) db.workerProfiles[k] = v;
    for (const [k, v] of Object.entries(seed.tasks)) if (!db.tasks[k]) db.tasks[k] = v;
    writeDb(db);
    return { ok: true } as T;
  }

  throw httpError(404, 'This action requires the KaamProof server.');
}
