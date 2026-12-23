import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type UserRole = 'admin' | 'supervisor' | 'worker' | 'customer';
export type ProCategory = 'Cooling' | 'Home care' | 'Repairs' | 'Moving';
export type TaskStatus =
  | 'assigned'
  | 'in_progress'
  | 'pending_verification'
  | 'approved_paid'
  | 'rejected_reupload';
export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type GeofenceStatus = 'on_site' | 'en_route' | 'out_of_zone';

export const BOOTSTRAP_ADMIN_EMAIL = 'arpitashukla878@gmail.com';

const SAMPLE_PANEL_BEFORE = '/src/assets/images/proof_panel_before_1795033968174.jpg';
const SAMPLE_PANEL_AFTER = '/src/assets/images/proof_panel_after_1795033969537.jpg';
const SAMPLE_SOLAR_BEFORE = '/src/assets/images/proof_solar_before_1795033969475.jpg';
const SAMPLE_SOLAR_AFTER = '/src/assets/images/proof_solar_after_1795033969437.jpg';

export interface AccountRecord {
  uid: string;
  email: string;
  displayName: string;
  passwordHash: string;
  createdAt: string;
}

export interface SessionRecord {
  tokenHash: string;
  uid: string;
  createdAt: string;
  expiresAt: string;
}

export interface UserProfileRecord {
  uid: string;
  displayName: string;
  role: UserRole;
  department: string;
  active: boolean;
  hourlyRateInr: number;
  avatarColor?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserPrivateInfoRecord {
  uid: string;
  email: string;
  phone: string;
  upiId: string;
  employeeCode: string;
  emergencyContact?: string;
  updatedAt: string;
}

export interface WorkerShowcaseRecord {
  uid: string;
  displayName: string;
  initials: string;
  category: ProCategory;
  specialty: string;
  area: string;
  bio: string;
  hourlyRateInr: number;
  rating: number;
  reviewsCount: number;
  available: boolean;
  verified: boolean;
  avatarBg?: string;
  sampleBeforeUrl?: string;
  sampleAfterUrl?: string;
  updatedAt: string;
}

export interface WorkerReviewRecord {
  id: string;
  workerUid: string;
  workerName: string;
  authorUid: string;
  authorName: string;
  rating: number;
  workQualityTag: string;
  comment: string;
  taskId?: string;
  createdAt: string;
}

export interface FieldTaskRecord {
  id: string;
  title: string;
  description?: string;
  category?: string;
  siteName: string;
  siteAddress: string;
  targetLat: number;
  targetLng: number;
  geofenceMeters: number;
  assignedToUid: string;
  assignedToName: string;
  createdByUid: string;
  priority: TaskPriority;
  status: TaskStatus;
  payoutInr: number;
  dueDate: string;
  beforePhotoUrl?: string;
  beforePhotoMeta?: string;
  beforeCapturedAt?: string;
  beforeLat?: number;
  beforeLng?: number;
  beforeDistanceMeters?: number;
  afterPhotoUrl?: string;
  afterPhotoMeta?: string;
  afterCapturedAt?: string;
  afterLat?: number;
  afterLng?: number;
  afterDistanceMeters?: number;
  workerNotes?: string;
  reviewNotes?: string;
  verifiedByUid?: string;
  verifiedAt?: string;
  payoutTxRef?: string;
  paymentStatus?: 'pending_payment' | 'escrow_paid' | 'released';
  paymentMethod?: 'upi' | 'card' | 'netbanking' | 'cash_on_proof';
  paymentTxRef?: string;
  paymentMeta?: string;
  paidAmountInr?: number;
  escrowFeeInr?: number;
  paidAt?: string;
  durationMinutes?: number;
  createdAt: string;
  updatedAt: string;
}

export interface WorkerLocationRecord {
  uid: string;
  displayName: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  activeTaskId?: string;
  activeSiteName?: string;
  distanceToSiteMeters?: number;
  geofenceStatus: GeofenceStatus;
  updatedAt: string;
}

export interface GpsLogRecord {
  id: string;
  uid: string;
  workerName: string;
  taskId: string;
  eventType: 'check_in' | 'before_proof' | 'after_proof' | 'periodic_ping';
  lat: number;
  lng: number;
  accuracyMeters: number;
  distanceFromSiteMeters: number;
  withinGeofence: boolean;
  createdAt: string;
}

export interface PayoutLedgerRecord {
  id: string;
  taskId: string;
  taskTitle: string;
  workerUid: string;
  workerName: string;
  amountInr: number;
  txRef: string;
  approvedByUid: string;
  status: 'released';
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  category:
    | 'task_assigned'
    | 'gps_alert'
    | 'proof_submitted'
    | 'payout_released'
    | 'proof_rejected'
    | 'system_rule';
  title: string;
  message: string;
  taskId?: string;
  read: boolean;
  createdAt: string;
}

export interface AutomationRuleRecord {
  id: string;
  name: string;
  trigger:
    | 'on_proof_submit'
    | 'on_geofence_breach'
    | 'on_payout_release'
    | 'on_task_overdue'
    | 'on_proof_reject';
  enabled: boolean;
  thresholdValue: number;
  channel: 'in_app_admin' | 'in_app_worker' | 'both';
  updatedByUid: string;
  updatedAt: string;
}

export interface DatabaseSchema {
  accounts: Record<string, AccountRecord>;
  sessions: Record<string, SessionRecord>;
  users: Record<string, UserProfileRecord>;
  privateInfo: Record<string, UserPrivateInfoRecord>;
  workerProfiles: Record<string, WorkerShowcaseRecord>;
  workerReviews: Record<string, WorkerReviewRecord>;
  tasks: Record<string, FieldTaskRecord>;
  workerLocations: Record<string, WorkerLocationRecord>;
  gpsLogs: Record<string, GpsLogRecord>;
  payouts: Record<string, PayoutLedgerRecord>;
  notifications: Record<string, NotificationRecord>;
  automationRules: Record<string, AutomationRuleRecord>;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'kaamproof-db.json');

export function sanitizeId(raw: unknown, fallbackPrefix = 'id'): string {
  const cleaned = String(raw ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

export function clampText(raw: unknown, maxLen: number): string {
  return String(raw ?? '').trim().slice(0, maxLen);
}

export function clampNumber(raw: unknown, min: number, max: number): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return min;
  return Math.min(max, Math.max(min, num));
}

export function normalizeEmail(raw: unknown): string {
  return String(raw ?? '').trim().toLowerCase().slice(0, 200);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = crypto.scryptSync(password, salt, expected.length);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function createSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function calculateDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase().slice(0, 4);
  }
  return (name.trim().slice(0, 2).toUpperCase() || 'KP').slice(0, 4);
}

function buildDefaultDatabase(): DatabaseSchema {
  const nowIso = new Date().toISOString();
  const twoHoursAgoIso = new Date(Date.now() - 2 * 3600 * 1000).toISOString();
  const fourHoursAgoIso = new Date(Date.now() - 4 * 3600 * 1000).toISOString();
  const yesterdayIso = new Date(Date.now() - 22 * 3600 * 1000).toISOString();

  const pros: WorkerShowcaseRecord[] = [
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

  const reviews: WorkerReviewRecord[] = [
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
    {
      id: 'rev_demo_vikram_1',
      workerUid: 'pro_vikram_sharma',
      workerName: 'Vikram Sharma',
      authorUid: 'client_meera_sen',
      authorName: 'Meera Sen',
      rating: 5,
      workQualityTag: 'Clear Diagnosis',
      comment:
        'Traced a tripping earth-leakage breaker, labelled the whole distribution board cleanly, and uploaded crystal-clear proof.',
      createdAt: new Date(Date.now() - 86400 * 1000 * 4).toISOString(),
    },
    {
      id: 'rev_demo_imran_1',
      workerUid: 'pro_imran_khan',
      workerName: 'Imran Khan',
      authorUid: 'client_siddharth_bose',
      authorName: 'Siddharth Bose',
      rating: 5,
      workQualityTag: 'Fair Pricing',
      comment:
        'Fixed our concealed mixer leak without breaking extra tiles. Explained valve costs upfront before starting work.',
      createdAt: new Date(Date.now() - 86400 * 1000 * 5).toISOString(),
    },
    {
      id: 'rev_demo_kavita_1',
      workerUid: 'pro_kavita_joshi',
      workerName: 'Kavita Joshi',
      authorUid: 'client_pooja_malhotra',
      authorName: 'Pooja Malhotra',
      rating: 5,
      workQualityTag: 'On-Time GPS',
      comment:
        'Checked TDS levels before and after membrane replacement and shared both readings in the proof notes.',
      createdAt: new Date(Date.now() - 86400 * 1000 * 6).toISOString(),
    },
  ];

  const workerProfiles: Record<string, WorkerShowcaseRecord> = {};
  for (const pro of pros) workerProfiles[pro.uid] = pro;

  const workerReviews: Record<string, WorkerReviewRecord> = {};
  for (const rev of reviews) workerReviews[rev.id] = rev;

  const users: Record<string, UserProfileRecord> = {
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
    pro_priya_nair: {
      uid: 'pro_priya_nair',
      displayName: 'Priya Nair',
      role: 'supervisor',
      department: 'Moving · Solar & Shifting',
      active: true,
      hourlyRateInr: 520,
      avatarColor: '#14261e',
      createdAt: yesterdayIso,
      updatedAt: nowIso,
    },
  };

  const privateInfo: Record<string, UserPrivateInfoRecord> = {
    pro_arjun_mehta: {
      uid: 'pro_arjun_mehta',
      email: 'arjun.mehta@kaamproof.in',
      phone: '+91 98112 44019',
      upiId: 'arjun.mehta@okaxis',
      employeeCode: 'KP-1042',
      emergencyContact: '+91 98110 00099',
      updatedAt: nowIso,
    },
    pro_neha_yadav: {
      uid: 'pro_neha_yadav',
      email: 'neha.yadav@kaamproof.in',
      phone: '+91 98731 82011',
      upiId: 'neha.yadav@okicici',
      employeeCode: 'KP-1088',
      emergencyContact: '+91 98110 00099',
      updatedAt: nowIso,
    },
    pro_priya_nair: {
      uid: 'pro_priya_nair',
      email: 'priya.nair@kaamproof.in',
      phone: '+91 99104 71200',
      upiId: 'priya.nair@oksbi',
      employeeCode: 'KP-1015',
      emergencyContact: '+91 98110 00099',
      updatedAt: nowIso,
    },
  };

  const workerLocations: Record<string, WorkerLocationRecord> = {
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
    pro_neha_yadav: {
      uid: 'pro_neha_yadav',
      displayName: 'Neha Yadav',
      lat: 28.4258,
      lng: 77.1011,
      accuracyMeters: 9,
      activeTaskId: 'task_demo_solar_clean',
      activeSiteName: 'Sector 56 Residential Enclave',
      distanceToSiteMeters: 18,
      geofenceStatus: 'on_site',
      updatedAt: nowIso,
    },
    pro_priya_nair: {
      uid: 'pro_priya_nair',
      displayName: 'Priya Nair',
      lat: 28.4912,
      lng: 77.0865,
      accuracyMeters: 16,
      activeTaskId: 'task_demo_solar_clean',
      activeSiteName: 'DLF CyberHub Rooftop',
      distanceToSiteMeters: 420,
      geofenceStatus: 'en_route',
      updatedAt: nowIso,
    },
    pro_vikram_sharma: {
      uid: 'pro_vikram_sharma',
      displayName: 'Vikram Sharma',
      lat: 28.4455,
      lng: 77.0992,
      accuracyMeters: 14,
      activeTaskId: 'demo_site_golfcourse',
      activeSiteName: 'Golf Course Rd Towers',
      distanceToSiteMeters: 92,
      geofenceStatus: 'on_site',
      updatedAt: nowIso,
    },
  };

  const tasks: Record<string, FieldTaskRecord> = {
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
      workerNotes: 'All 24 breakers traced, cable ties secured, and cooling load tested cleanly.',
      durationMinutes: 118,
      createdAt: fourHoursAgoIso,
      updatedAt: twoHoursAgoIso,
    },
    task_demo_solar_clean: {
      id: 'task_demo_solar_clean',
      title: 'Rooftop Solar & Home Exterior Deep Clean',
      description:
        'Deionized water wash and bird-dropping removal on Array B strings 1-4 with Before/After checklist.',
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
      workerNotes:
        'Completed all 48 modules with soft bristle brush; yield increased by 18.4% post wash.',
      reviewNotes: 'Clean surface clarity verified on both photos. Payout approved.',
      verifiedByUid: 'system_seed',
      verifiedAt: twoHoursAgoIso,
      payoutTxRef: 'KP-PAY-9482A1',
      durationMinutes: 94,
      createdAt: yesterdayIso,
      updatedAt: twoHoursAgoIso,
    },
  };

  const payouts: Record<string, PayoutLedgerRecord> = {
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
  };

  const gpsLogs: Record<string, GpsLogRecord> = {
    gps_demo_01: {
      id: 'gps_demo_01',
      uid: 'pro_arjun_mehta',
      workerName: 'Arjun Mehta',
      taskId: 'task_demo_panel_audit',
      eventType: 'before_proof',
      lat: 28.46391,
      lng: 77.08198,
      accuracyMeters: 11,
      distanceFromSiteMeters: 14,
      withinGeofence: true,
      createdAt: fourHoursAgoIso,
    },
    gps_demo_02: {
      id: 'gps_demo_02',
      uid: 'pro_arjun_mehta',
      workerName: 'Arjun Mehta',
      taskId: 'task_demo_panel_audit',
      eventType: 'after_proof',
      lat: 28.46402,
      lng: 77.08203,
      accuracyMeters: 9,
      distanceFromSiteMeters: 6,
      withinGeofence: true,
      createdAt: twoHoursAgoIso,
    },
  };

  const automationRules: Record<string, AutomationRuleRecord> = {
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
    rule_payout_release: {
      id: 'rule_payout_release',
      name: 'Notify Worker Instantly When Escrow Payment Releases',
      trigger: 'on_payout_release',
      enabled: true,
      thresholdValue: 0,
      channel: 'in_app_worker',
      updatedByUid: 'system_seed',
      updatedAt: nowIso,
    },
    rule_proof_reject: {
      id: 'rule_proof_reject',
      name: 'Require Re-Upload Alert on Rejected Proof Photos',
      trigger: 'on_proof_reject',
      enabled: true,
      thresholdValue: 1,
      channel: 'both',
      updatedByUid: 'system_seed',
      updatedAt: nowIso,
    },
  };

  const notifications: Record<string, NotificationRecord> = {
    notif_demo_pending: {
      id: 'notif_demo_pending',
      recipientUid: 'ADMIN_BROADCAST',
      category: 'proof_submitted',
      title: 'Before/After Proof Ready for Audit',
      message:
        'Arjun Mehta submitted Before & After photos for "Split AC & Distribution Panel Servicing". Verify to release ₹1,950.',
      taskId: 'task_demo_panel_audit',
      read: false,
      createdAt: twoHoursAgoIso,
    },
    notif_demo_paid: {
      id: 'notif_demo_paid',
      recipientUid: 'ADMIN_BROADCAST',
      category: 'payout_released',
      title: 'Escrow Payout Disbursed · ₹1,850',
      message:
        'Neha Yadav received ₹1,850 (KP-PAY-9482A1) after rooftop solar array verification.',
      taskId: 'task_demo_solar_clean',
      read: true,
      createdAt: fourHoursAgoIso,
    },
  };

  return {
    accounts: {},
    sessions: {},
    users,
    privateInfo,
    workerProfiles,
    workerReviews,
    tasks,
    workerLocations,
    gpsLogs,
    payouts,
    notifications,
    automationRules,
  };
}

let dbCache: DatabaseSchema | null = null;

export function getConfiguredAdminEmail(): string {
  const fromEnv = normalizeEmail(process.env.ADMIN_EMAIL);
  return isValidEmail(fromEnv) ? fromEnv : BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
}

export function ensureBackendAdminAccount(db: DatabaseSchema): boolean {
  const adminEmail = getConfiguredAdminEmail();
  const adminPassword = String(process.env.ADMIN_PASSWORD ?? '');
  if (!adminPassword || adminPassword.length < 6) {
    return false;
  }

  const nowIso = new Date().toISOString();
  const existing = Object.values(db.accounts).find((a) => a.email === adminEmail);
  if (existing) {
    let changed = false;
    if (!verifyPassword(adminPassword, existing.passwordHash)) {
      existing.passwordHash = hashPassword(adminPassword);
      changed = true;
    }
    const existingProfile = db.users[existing.uid];
    if (!existingProfile) {
      db.users[existing.uid] = {
        uid: existing.uid,
        displayName: existing.displayName || 'KaamProof Admin',
        role: 'admin',
        department: 'Operations Command',
        active: true,
        hourlyRateInr: 850,
        avatarColor: '#14261e',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      changed = true;
    } else if (existingProfile.role !== 'admin' || !existingProfile.active) {
      existingProfile.role = 'admin';
      existingProfile.active = true;
      existingProfile.updatedAt = nowIso;
      changed = true;
    }
    if (!db.privateInfo[existing.uid]) {
      db.privateInfo[existing.uid] = {
        uid: existing.uid,
        email: adminEmail,
        phone: '',
        upiId: '',
        employeeCode: 'KP-ADMIN-01',
        updatedAt: nowIso,
      };
      changed = true;
    }
    return changed;
  }

  const uid = 'usr_admin_owner';
  db.accounts[uid] = {
    uid,
    email: adminEmail,
    displayName: 'KaamProof Admin',
    passwordHash: hashPassword(adminPassword),
    createdAt: nowIso,
  };
  db.users[uid] = {
    uid,
    displayName: 'KaamProof Admin',
    role: 'admin',
    department: 'Operations Command',
    active: true,
    hourlyRateInr: 850,
    avatarColor: '#14261e',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  db.privateInfo[uid] = {
    uid,
    email: adminEmail,
    phone: '',
    upiId: '',
    employeeCode: 'KP-ADMIN-01',
    updatedAt: nowIso,
  };
  return true;
}

export function getDb(): DatabaseSchema {
  if (dbCache) return dbCache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
      const defaults = buildDefaultDatabase();
      dbCache = {
        accounts: parsed.accounts ?? defaults.accounts,
        sessions: parsed.sessions ?? defaults.sessions,
        users: parsed.users ?? defaults.users,
        privateInfo: parsed.privateInfo ?? defaults.privateInfo,
        workerProfiles: parsed.workerProfiles ?? defaults.workerProfiles,
        workerReviews: parsed.workerReviews ?? defaults.workerReviews,
        tasks: parsed.tasks ?? defaults.tasks,
        workerLocations: parsed.workerLocations ?? defaults.workerLocations,
        gpsLogs: parsed.gpsLogs ?? defaults.gpsLogs,
        payouts: parsed.payouts ?? defaults.payouts,
        notifications: parsed.notifications ?? defaults.notifications,
        automationRules: parsed.automationRules ?? defaults.automationRules,
      };
      if (ensureBackendAdminAccount(dbCache)) {
        saveDb(dbCache);
      }
      return dbCache;
    } catch (err) {
      console.warn('Corrupt database file detected, rebuilding defaults:', err);
    }
  }
  dbCache = buildDefaultDatabase();
  ensureBackendAdminAccount(dbCache);
  saveDb(dbCache);
  return dbCache;
}

export function saveDb(next: DatabaseSchema = getDb()): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DB_FILE}.tmp.${process.pid}.${Date.now()}`;
  fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
  dbCache = next;
}

export function pruneExpiredSessions(db: DatabaseSchema): void {
  const now = Date.now();
  let changed = false;
  for (const [hash, session] of Object.entries(db.sessions)) {
    if (Date.parse(session.expiresAt) <= now) {
      delete db.sessions[hash];
      changed = true;
    }
  }
  if (changed) saveDb(db);
}

export function seedDemoRecordsIntoDb(db: DatabaseSchema, adminUid: string, adminName: string): void {
  const defaults = buildDefaultDatabase();
  const nowIso = new Date().toISOString();

  for (const [uid, pro] of Object.entries(defaults.workerProfiles)) {
    if (!db.workerProfiles[uid]) db.workerProfiles[uid] = pro;
  }
  for (const [uid, u] of Object.entries(defaults.users)) {
    if (!db.users[uid]) db.users[uid] = u;
  }
  for (const [uid, p] of Object.entries(defaults.privateInfo)) {
    if (!db.privateInfo[uid]) db.privateInfo[uid] = p;
  }
  for (const [uid, l] of Object.entries(defaults.workerLocations)) {
    if (!db.workerLocations[uid]) db.workerLocations[uid] = l;
  }
  for (const [id, t] of Object.entries(defaults.tasks)) {
    if (!db.tasks[id]) db.tasks[id] = { ...t, createdByUid: adminUid };
  }
  db.tasks.task_demo_live_checkin = {
    id: 'task_demo_live_checkin',
    title: 'Site Inspection & Before/After Proof Check-In',
    description:
      'Use live GPS & camera/file upload in Photo Proof to upload Before Work and After Work photos to test escrow payout release.',
    category: 'Repairs',
    siteName: 'Sector 56 Service Hub',
    siteAddress: 'Plot 18, Sector 56, Gurugram',
    targetLat: 28.4258,
    targetLng: 77.1011,
    geofenceMeters: 500,
    assignedToUid: adminUid,
    assignedToName: adminName,
    createdByUid: adminUid,
    priority: 'urgent',
    status: 'assigned',
    payoutInr: 1500,
    dueDate: nowIso.slice(0, 10),
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  for (const [id, p] of Object.entries(defaults.payouts)) {
    if (!db.payouts[id]) db.payouts[id] = p;
  }
  for (const [id, g] of Object.entries(defaults.gpsLogs)) {
    if (!db.gpsLogs[id]) db.gpsLogs[id] = g;
  }
  for (const [id, r] of Object.entries(defaults.automationRules)) {
    if (!db.automationRules[id]) db.automationRules[id] = { ...r, updatedByUid: adminUid };
  }
  for (const [id, n] of Object.entries(defaults.notifications)) {
    if (!db.notifications[id]) db.notifications[id] = n;
  }
  saveDb(db);
}
