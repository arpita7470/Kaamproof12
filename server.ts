import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { CHAT_SYSTEM_INSTRUCTION, getGeminiClient } from './server/gemini.ts';
import {
  calculateDistanceMeters,
  clampNumber,
  clampText,
  createSessionToken,
  getConfiguredAdminEmail,
  getDb,
  hashPassword,
  hashToken,
  isValidEmail,
  makeInitials,
  normalizeEmail,
  pruneExpiredSessions,
  sanitizeId,
  saveDb,
  seedDemoRecordsIntoDb,
  verifyPassword,
  type DatabaseSchema,
  type ProCategory,
  type TaskPriority,
  type UserProfileRecord,
  type UserRole,
} from './server/store.ts';

const PORT = Number(process.env.PORT) || 3000;
const SESSION_COOKIE_NAME = 'kp_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads', 'proofs');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SAMPLE_PANEL_BEFORE = '/src/assets/images/proof_panel_before_1795033968174.jpg';
const SAMPLE_PANEL_AFTER = '/src/assets/images/proof_panel_after_1795033969537.jpg';

const VALID_CATEGORIES = new Set<ProCategory>(['Cooling', 'Home care', 'Repairs', 'Moving']);
const VALID_PRIORITIES = new Set<TaskPriority>(['low', 'medium', 'high', 'urgent']);
const VALID_ROLES = new Set<UserRole>(['admin', 'supervisor', 'worker', 'customer']);

interface AuthRequest extends Request {
  authUid?: string;
  authProfile?: UserProfileRecord;
  authEmail?: string;
  authTokenHash?: string;
}

function sanitizeSegment(input: unknown): string {
  return String(input ?? '')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
}

function escapeCsvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

function parseCookies(header?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!header) return result;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      result[key] = decodeURIComponent(val);
    } catch {
      result[key] = val;
    }
  }
  return result;
}

function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[SESSION_COOKIE_NAME] || null;
}

function setSessionCookie(res: Response, token: string): void {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const secure = process.env.NODE_ENV === 'production';
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAge}`,
    'SameSite=Lax',
    ...(secure ? ['Secure'] : []),
  ];
  res.setHeader('Set-Cookie', attrs.join('; '));
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax`,
  );
}

function createAndStoreSession(db: DatabaseSchema, uid: string): string {
  pruneExpiredSessions(db);
  const token = createSessionToken();
  const tokenHash = hashToken(token);
  const now = Date.now();
  db.sessions[tokenHash] = {
    tokenHash,
    uid,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + SESSION_TTL_MS).toISOString(),
  };
  saveDb(db);
  return token;
}

function isOpsRole(role?: UserRole): boolean {
  return role === 'admin' || role === 'supervisor';
}

function toAuthUser(uid: string, email: string, profile: UserProfileRecord) {
  return {
    uid,
    email,
    displayName: profile.displayName,
    role: profile.role,
  };
}

function requireAuth(req: AuthRequest, res: Response, next: NextFunction): void {
  const token = extractSessionToken(req);
  if (!token) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  const db = getDb();
  pruneExpiredSessions(db);
  const tokenHash = hashToken(token);
  const session = db.sessions[tokenHash];
  if (!session) {
    res.status(401).json({ error: 'Your session expired. Please sign in again.' });
    return;
  }
  const profile = db.users[session.uid];
  const account = db.accounts[session.uid];
  if (!profile || !profile.active) {
    res.status(401).json({ error: 'This account is inactive or no longer exists.' });
    return;
  }
  req.authUid = session.uid;
  req.authProfile = profile;
  req.authEmail = account?.email || db.privateInfo[session.uid]?.email || '';
  req.authTokenHash = tokenHash;
  next();
}

function requireOps(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authProfile || !isOpsRole(req.authProfile.role)) {
    res.status(403).json({ error: 'Admin or Supervisor access is required for this action.' });
    return;
  }
  next();
}

function requireAdmin(req: AuthRequest, res: Response, next: NextFunction): void {
  if (!req.authProfile || req.authProfile.role !== 'admin') {
    res.status(403).json({ error: 'Admin access is required for this action.' });
    return;
  }
  next();
}

function addNotification(
  db: DatabaseSchema,
  params: {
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
  },
): void {
  const notifId = sanitizeId(`notif_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  db.notifications[notifId] = {
    id: notifId,
    recipientUid: clampText(params.recipientUid, 128),
    category: params.category,
    title: clampText(params.title, 140),
    message: clampText(params.message, 400),
    ...(params.taskId ? { taskId: sanitizeId(params.taskId) } : {}),
    read: false,
    createdAt: new Date().toISOString(),
  };
}

function buildWorkspacePayload(db: DatabaseSchema, uid: string, profile: UserProfileRecord) {
  const ops = isOpsRole(profile.role);
  const allTasks = Object.values(db.tasks).sort(
    (a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt),
  );
  const tasks = ops
    ? allTasks
    : allTasks.filter((t) => t.assignedToUid === uid || t.createdByUid === uid);

  const users = ops
    ? Object.values(db.users).sort((a, b) => a.displayName.localeCompare(b.displayName))
    : [profile];

  const allLocations = Object.values(db.workerLocations);
  const workerLocations = ops ? allLocations : allLocations.filter((l) => l.uid === uid);

  const allGpsLogs = Object.values(db.gpsLogs).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const gpsLogs = ops ? allGpsLogs : allGpsLogs.filter((g) => g.uid === uid);

  const allPayouts = Object.values(db.payouts).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const payouts = ops ? allPayouts : allPayouts.filter((p) => p.workerUid === uid);

  const allNotifications = Object.values(db.notifications).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const notifications = ops
    ? allNotifications
    : allNotifications.filter((n) => n.recipientUid === uid);

  const workerProfiles = Object.values(db.workerProfiles);
  const workerReviews = Object.values(db.workerReviews).sort(
    (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
  );
  const automationRules = Object.values(db.automationRules);

  return {
    profile,
    privateInfo: db.privateInfo[uid] ?? null,
    users,
    tasks,
    workerLocations,
    gpsLogs,
    payouts,
    notifications,
    automationRules,
    workerProfiles,
    workerReviews,
  };
}

function coerceCategory(raw: unknown): ProCategory {
  return VALID_CATEGORIES.has(raw as ProCategory) ? (raw as ProCategory) : 'Cooling';
}

function coercePriority(raw: unknown): TaskPriority {
  return VALID_PRIORITIES.has(raw as TaskPriority) ? (raw as TaskPriority) : 'medium';
}

async function startServer(): Promise<void> {
  // Initialize local persistent database on boot
  getDb();

  const app = express();
  app.use(express.json({ limit: '10mb' }));

  // Serve uploaded before/after proof photos
  app.use(
    '/uploads/proofs',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: false,
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'KaamProof', timestamp: new Date().toISOString() });
  });

  // Public worker directory & customer reviews (no private PII)
  app.get('/api/public/showcase', (_req, res) => {
    const db = getDb();
    res.json({
      workerProfiles: Object.values(db.workerProfiles),
      workerReviews: Object.values(db.workerReviews).sort(
        (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
      ),
    });
  });

  // ── Normal Email + Password Authentication ─────────────────────────────

  app.post('/api/auth/signup', (req, res) => {
    const { email, password, accountType, displayName, phone, area, category, specialty, hourlyRateInr, upiId } =
      req.body ?? {};
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address (for example, name@gmail.com).' });
      return;
    }
    const rawPassword = String(password ?? '');
    if (rawPassword.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (rawPassword.length > 128) {
      res.status(400).json({ error: 'Password is too long.' });
      return;
    }

    const adminEmail = getConfiguredAdminEmail();
    if (cleanEmail === adminEmail) {
      res.status(403).json({
        error: 'Admin accounts cannot be created via public Sign Up. Please sign in from the Admin portal.',
      });
      return;
    }

    const db = getDb();
    const existing = Object.values(db.accounts).find((a) => a.email === cleanEmail);
    if (existing) {
      res.status(409).json({ error: 'This email is already registered. Switch to Sign In and enter your password.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const uid = sanitizeId(`usr_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`);
    const isBootstrapAdmin = false;
    const chosenType = accountType === 'worker' ? 'worker' : 'customer';
    const role: UserRole = chosenType;
    const cleanName =
      clampText(displayName, 100) ||
      clampText(cleanEmail.split('@')[0], 100) ||
      (chosenType === 'customer' ? 'KaamProof Customer' : 'Field Member');
    const cleanRate =
      chosenType === 'customer'
        ? 0
        : clampNumber(hourlyRateInr ?? 450, 0, 100000);
    const chosenCategory = coerceCategory(category);
    const cleanSpecialty = clampText(specialty, 80) || 'Field Specialist';
    const cleanArea = clampText(area, 80) || 'Gurugram';

    db.accounts[uid] = {
      uid,
      email: cleanEmail,
      displayName: cleanName,
      passwordHash: hashPassword(rawPassword),
      createdAt: nowIso,
    };

    const profile: UserProfileRecord = {
      uid,
      displayName: cleanName,
      role,
      department: isBootstrapAdmin
        ? 'Operations Command'
        : chosenType === 'customer'
          ? clampText(area || 'Customer Account · Gurugram', 80)
          : clampText(`${chosenCategory} · ${cleanSpecialty}`, 80),
      active: true,
      hourlyRateInr: cleanRate,
      avatarColor: chosenType === 'customer' ? '#eb6a48' : '#1d8a7e',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.users[uid] = profile;

    const empCode =
      chosenType === 'customer'
        ? `CUST-${uid.slice(-4).toUpperCase()}`
        : `KP-${uid.slice(-4).toUpperCase()}`;
    const priv = {
      uid,
      email: cleanEmail,
      phone: clampText(phone, 30) || 'Not added',
      upiId:
        chosenType === 'customer'
          ? 'Customer Wallet / UPI'
          : clampText(upiId, 100) || 'Not added',
      employeeCode: empCode,
      emergencyContact: cleanArea,
      updatedAt: nowIso,
    };
    db.privateInfo[uid] = priv;

    if (!isBootstrapAdmin && chosenType === 'worker') {
      db.workerProfiles[uid] = {
        uid,
        displayName: cleanName,
        initials: makeInitials(cleanName),
        category: chosenCategory,
        specialty: cleanSpecialty,
        area: cleanArea,
        bio: 'Verified KaamProof specialist capturing GPS check-ins and Before/After work photos.',
        hourlyRateInr: cleanRate,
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

    const token = createAndStoreSession(db, uid);
    setSessionCookie(res, token);

    res.status(201).json({
      token,
      user: toAuthUser(uid, cleanEmail, profile),
      profile,
      privateInfo: priv,
    });
  });

  app.post('/api/auth/signin', (req, res) => {
    const { email, password, accountType, displayName, area, phone } = req.body ?? {};
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      res.status(400).json({ error: 'Please enter a valid email address (for example, name@gmail.com).' });
      return;
    }
    const rawPassword = String(password ?? '');
    if (!rawPassword) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const db = getDb();
    const account = Object.values(db.accounts).find((a) => a.email === cleanEmail);
    if (!account || !verifyPassword(rawPassword, account.passwordHash)) {
      res.status(401).json({ error: 'Incorrect email or password. Please check your details or switch to Sign Up.' });
      return;
    }

    const profile = db.users[account.uid];
    if (!profile || !profile.active) {
      res.status(403).json({ error: 'This account has been disabled. Contact the KaamProof administrator.' });
      return;
    }

    // Ensure configured backend admin always retains admin role
    if (cleanEmail === getConfiguredAdminEmail() && profile.role !== 'admin') {
      profile.role = 'admin';
      profile.updatedAt = new Date().toISOString();
    }

    // Allow customer/worker to switch between customer and worker views during sign-in if selected
    if (
      (accountType === 'customer' || accountType === 'worker') &&
      (profile.role === 'customer' || profile.role === 'worker') &&
      profile.role !== accountType
    ) {
      profile.role = accountType;
      if (displayName) profile.displayName = clampText(displayName, 100) || profile.displayName;
      if (area && accountType === 'customer') profile.department = clampText(area, 80);
      profile.updatedAt = new Date().toISOString();
      if (phone && db.privateInfo[account.uid]) {
        db.privateInfo[account.uid].phone = clampText(phone, 30);
        db.privateInfo[account.uid].updatedAt = new Date().toISOString();
      }
    }

    const token = createAndStoreSession(db, account.uid);
    setSessionCookie(res, token);

    res.json({
      token,
      user: toAuthUser(account.uid, account.email, profile),
      profile,
      privateInfo: db.privateInfo[account.uid] ?? null,
    });
  });

  app.post('/api/auth/signout', (req: AuthRequest, res) => {
    const token = extractSessionToken(req);
    if (token) {
      const db = getDb();
      const tokenHash = hashToken(token);
      if (db.sessions[tokenHash]) {
        delete db.sessions[tokenHash];
        saveDb(db);
      }
    }
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    res.json({
      user: toAuthUser(req.authUid!, req.authEmail || '', req.authProfile!),
      profile: req.authProfile!,
      privateInfo: db.privateInfo[req.authUid!] ?? null,
    });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthRequest, res) => {
    const { currentPassword, newPassword } = req.body ?? {};
    const db = getDb();
    const account = db.accounts[req.authUid!];
    if (!account) {
      res.status(404).json({ error: 'Account record not found.' });
      return;
    }
    if (!verifyPassword(String(currentPassword ?? ''), account.passwordHash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    const cleanNew = String(newPassword ?? '');
    if (cleanNew.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }
    account.passwordHash = hashPassword(cleanNew);
    saveDb(db);
    res.json({ ok: true, message: 'Password updated successfully.' });
  });

  // ── Workspace & Data Sync ──────────────────────────────────────────────

  app.get('/api/workspace', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    res.json(buildWorkspacePayload(db, req.authUid!, req.authProfile!));
  });

  // ── Profile Updates ────────────────────────────────────────────────────

  app.post('/api/profile/role', requireAuth, (req: AuthRequest, res) => {
    const { targetType } = req.body ?? {};
    if (targetType !== 'customer' && targetType !== 'worker') {
      res.status(400).json({ error: 'Invalid account type.' });
      return;
    }
    const db = getDb();
    const profile = db.users[req.authUid!];
    if (!profile || (profile.role !== 'customer' && profile.role !== 'worker')) {
      res.status(403).json({ error: 'Only Customer and Worker accounts can switch roles.' });
      return;
    }
    profile.role = targetType;
    profile.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ profile });
  });

  app.post('/api/profile/worker', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const uid = req.authUid!;
    const profile = db.users[uid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const cleanName = clampText(body.displayName, 100) || profile.displayName || 'Field Professional';
    const category = coerceCategory(body.category);
    const specialty = clampText(body.specialty, 80) || 'Field Specialist';
    const area = clampText(body.area, 80) || 'Gurugram';
    const bio =
      clampText(body.bio, 320) ||
      'Verified KaamProof specialist with Before & After photo documentation.';
    const rate = clampNumber(body.hourlyRateInr ?? profile.hourlyRateInr ?? 450, 0, 100000);

    profile.displayName = cleanName;
    if (profile.role === 'customer' || profile.role === 'worker') {
      profile.role = 'worker';
    }
    profile.department = clampText(`${category} · ${specialty}`, 80);
    profile.hourlyRateInr = rate;
    profile.updatedAt = nowIso;

    db.privateInfo[uid] = {
      uid,
      email: clampText(body.email || req.authEmail || db.privateInfo[uid]?.email || '', 200),
      phone: clampText(body.phone, 30) || 'Not added',
      upiId: clampText(body.upiId, 100) || 'Not added',
      employeeCode:
        clampText(body.employeeCode, 40) ||
        db.privateInfo[uid]?.employeeCode ||
        `KP-${uid.slice(-4).toUpperCase()}`,
      emergencyContact: clampText(body.emergencyContact, 120),
      updatedAt: nowIso,
    };

    const existingShowcase = db.workerProfiles[uid];
    db.workerProfiles[uid] = {
      uid,
      displayName: cleanName,
      initials: makeInitials(cleanName),
      category,
      specialty,
      area,
      bio,
      hourlyRateInr: rate,
      rating: clampNumber(existingShowcase?.rating ?? 4.9, 0, 5),
      reviewsCount: clampNumber(existingShowcase?.reviewsCount ?? 1, 0, 1000000),
      available: Boolean(body.available ?? true),
      verified: existingShowcase?.verified ?? false,
      avatarBg: existingShowcase?.avatarBg || '#1d8a7e',
      sampleBeforeUrl: existingShowcase?.sampleBeforeUrl || SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: existingShowcase?.sampleAfterUrl || SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    };

    saveDb(db);
    res.json({ ok: true, profile, privateInfo: db.privateInfo[uid], workerProfile: db.workerProfiles[uid] });
  });

  app.post('/api/profile/customer', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const uid = req.authUid!;
    const profile = db.users[uid];
    if (!profile) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const cleanName = clampText(body.displayName, 100) || profile.displayName || 'KaamProof Customer';
    const area = clampText(body.area, 80) || 'Customer Account · Gurugram';

    profile.displayName = cleanName;
    if (profile.role === 'customer' || profile.role === 'worker') {
      profile.role = 'customer';
      profile.hourlyRateInr = 0;
    }
    profile.department = area;
    profile.updatedAt = nowIso;

    db.privateInfo[uid] = {
      uid,
      email: clampText(body.email || req.authEmail || db.privateInfo[uid]?.email || '', 200),
      phone: clampText(body.phone, 30) || 'Not added',
      upiId: 'Customer Wallet / UPI',
      employeeCode: db.privateInfo[uid]?.employeeCode || `CUST-${uid.slice(-4).toUpperCase()}`,
      emergencyContact: clampText(body.area, 120),
      updatedAt: nowIso,
    };
    saveDb(db);
    res.json({ ok: true, profile, privateInfo: db.privateInfo[uid] });
  });

  // ── Reviews / Feedback ─────────────────────────────────────────────────

  app.post('/api/reviews', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const reviewId = sanitizeId(`rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const comment = clampText(body.comment, 500);
    if (!comment) {
      res.status(400).json({ error: 'Please write a short feedback comment.' });
      return;
    }
    const record = {
      id: reviewId,
      workerUid: sanitizeId(body.workerUid),
      workerName: clampText(body.workerName, 100) || 'Field Professional',
      authorUid: req.authUid!,
      authorName: req.authProfile!.displayName || clampText(body.authorName, 100) || 'KaamProof Client',
      rating: clampNumber(Math.round(Number(body.rating) || 5), 1, 5),
      workQualityTag: clampText(body.workQualityTag, 60) || 'Verified Work',
      comment,
      ...(body.taskId ? { taskId: sanitizeId(body.taskId) } : {}),
      createdAt: new Date().toISOString(),
    };
    db.workerReviews[reviewId] = record;
    saveDb(db);
    res.status(201).json({ id: reviewId, review: record });
  });

  // ── Tasks & Before/After Proof Workflow ────────────────────────────────

  app.post('/api/tasks', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const taskId = sanitizeId(`task_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
    const nowIso = new Date().toISOString();
    const assignedToUid = sanitizeId(body.assignedToUid || req.authUid!);
    const payoutInr = clampNumber(body.payoutInr ?? 500, 0, 1000000);
    const title = clampText(body.title, 140) || 'Field Inspection Task';
    const siteName = clampText(body.siteName, 120) || 'Assigned Site';

    db.tasks[taskId] = {
      id: taskId,
      title,
      description: clampText(body.description, 1000),
      category: clampText(body.category, 60) || 'Maintenance',
      siteName,
      siteAddress: clampText(body.siteAddress, 240) || 'Field Location',
      targetLat: clampNumber(body.targetLat ?? 28.4595, -90, 90),
      targetLng: clampNumber(body.targetLng ?? 77.0266, -180, 180),
      geofenceMeters: clampNumber(body.geofenceMeters ?? 250, 25, 50000),
      assignedToUid,
      assignedToName: clampText(body.assignedToName, 100) || 'Field Worker',
      createdByUid: req.authUid!,
      priority: coercePriority(body.priority),
      status: 'assigned',
      payoutInr,
      dueDate: clampText(body.dueDate, 40) || nowIso.slice(0, 10),
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    addNotification(db, {
      recipientUid: assignedToUid,
      category: 'task_assigned',
      title: 'New Work Order Assigned',
      message: `${clampText(title, 80)} at ${clampText(siteName, 60)} · Payout ₹${Math.round(payoutInr)} upon Before/After photo verification.`,
      taskId,
    });

    saveDb(db);
    res.status(201).json({ id: taskId, task: db.tasks[taskId] });
  });

  app.delete('/api/tasks/:id', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (!isOpsRole(req.authProfile!.role) && task.createdByUid !== req.authUid!) {
      res.status(403).json({ error: 'You do not have permission to delete this task.' });
      return;
    }
    delete db.tasks[taskId];
    saveDb(db);
    res.json({ ok: true });
  });

  function recordGpsInternal(
    db: DatabaseSchema,
    params: {
      uid: string;
      displayName: string;
      lat: number;
      lng: number;
      accuracyMeters: number;
      taskId?: string;
      eventType: 'check_in' | 'before_proof' | 'after_proof' | 'periodic_ping';
    },
  ): { distanceMeters: number; withinGeofence: boolean } {
    const activeTask = params.taskId ? db.tasks[params.taskId] : undefined;
    const distanceMeters = activeTask
      ? calculateDistanceMeters(params.lat, params.lng, activeTask.targetLat, activeTask.targetLng)
      : 0;
    const radius = activeTask?.geofenceMeters ?? 250;
    const withinGeofence = !activeTask || distanceMeters <= radius;
    const geofenceStatus = !activeTask
      ? 'en_route'
      : withinGeofence
        ? 'on_site'
        : distanceMeters <= radius * 3
          ? 'en_route'
          : 'out_of_zone';
    const nowIso = new Date().toISOString();

    db.workerLocations[params.uid] = {
      uid: params.uid,
      displayName: clampText(params.displayName, 100),
      lat: clampNumber(params.lat, -90, 90),
      lng: clampNumber(params.lng, -180, 180),
      accuracyMeters: clampNumber(params.accuracyMeters, 0, 100000),
      ...(activeTask
        ? {
            activeTaskId: activeTask.id,
            activeSiteName: activeTask.siteName,
            distanceToSiteMeters: distanceMeters,
          }
        : {}),
      geofenceStatus,
      updatedAt: nowIso,
    };

    if (activeTask) {
      const logId = sanitizeId(`gps_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
      db.gpsLogs[logId] = {
        id: logId,
        uid: params.uid,
        workerName: clampText(params.displayName, 100),
        taskId: activeTask.id,
        eventType: params.eventType,
        lat: clampNumber(params.lat, -90, 90),
        lng: clampNumber(params.lng, -180, 180),
        accuracyMeters: clampNumber(params.accuracyMeters, 0, 100000),
        distanceFromSiteMeters: distanceMeters,
        withinGeofence,
        createdAt: nowIso,
      };

      if (!withinGeofence && params.eventType !== 'periodic_ping') {
        addNotification(db, {
          recipientUid: 'ADMIN_BROADCAST',
          category: 'gps_alert',
          title: 'GPS Geofence Deviation Alert',
          message: `${params.displayName} captured ${params.eventType.replace('_', ' ')} ${distanceMeters}m away from ${activeTask.siteName} (limit ${radius}m).`,
          taskId: activeTask.id,
        });
      }
    }

    return { distanceMeters, withinGeofence };
  }

  app.post('/api/gps/ping', requireAuth, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const coords = body.coords ?? {};
    const eventType =
      body.eventType === 'before_proof' ||
      body.eventType === 'after_proof' ||
      body.eventType === 'periodic_ping'
        ? body.eventType
        : 'check_in';
    const result = recordGpsInternal(db, {
      uid: req.authUid!,
      displayName: req.authProfile!.displayName,
      lat: clampNumber(coords.lat ?? 28.4595, -90, 90),
      lng: clampNumber(coords.lng ?? 77.0266, -180, 180),
      accuracyMeters: clampNumber(coords.accuracyMeters ?? 15, 0, 100000),
      taskId: body.activeTaskId ? sanitizeId(body.activeTaskId) : undefined,
      eventType,
    });
    saveDb(db);
    res.json(result);
  });

  app.post('/api/tasks/:id/before-proof', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (
      !isOpsRole(req.authProfile!.role) &&
      task.assignedToUid !== req.authUid! &&
      task.createdByUid !== req.authUid!
    ) {
      res.status(403).json({ error: 'Not authorized to upload proof for this task.' });
      return;
    }
    const { photoUrl, sha256, coords } = req.body ?? {};
    const lat = clampNumber(coords?.lat ?? task.targetLat, -90, 90);
    const lng = clampNumber(coords?.lng ?? task.targetLng, -180, 180);
    const distanceMeters = calculateDistanceMeters(lat, lng, task.targetLat, task.targetLng);
    const nowIso = new Date().toISOString();

    task.status = 'in_progress';
    task.beforePhotoUrl = clampText(photoUrl, 500);
    task.beforePhotoMeta = clampText(
      `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${distanceMeters}m from site · hash:${String(sha256 || '').slice(0, 8)}`,
      300,
    );
    task.beforeCapturedAt = clampText(coords?.capturedAt || nowIso, 60);
    task.beforeLat = lat;
    task.beforeLng = lng;
    task.beforeDistanceMeters = Math.max(0, distanceMeters);
    task.updatedAt = nowIso;

    recordGpsInternal(db, {
      uid: req.authUid!,
      displayName: req.authProfile!.displayName,
      lat,
      lng,
      accuracyMeters: clampNumber(coords?.accuracyMeters ?? 15, 0, 100000),
      taskId: task.id,
      eventType: 'before_proof',
    });

    saveDb(db);
    res.json({ ok: true, task });
  });

  app.post('/api/tasks/:id/after-proof', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (
      !isOpsRole(req.authProfile!.role) &&
      task.assignedToUid !== req.authUid! &&
      task.createdByUid !== req.authUid!
    ) {
      res.status(403).json({ error: 'Not authorized to upload proof for this task.' });
      return;
    }
    if (!task.beforePhotoUrl) {
      res.status(400).json({ error: 'Before-work photo proof is required before uploading After-work photo.' });
      return;
    }
    const { photoUrl, sha256, coords, workerNotes } = req.body ?? {};
    const lat = clampNumber(coords?.lat ?? task.targetLat, -90, 90);
    const lng = clampNumber(coords?.lng ?? task.targetLng, -180, 180);
    const distanceMeters = calculateDistanceMeters(lat, lng, task.targetLat, task.targetLng);
    const nowIso = new Date().toISOString();
    const capturedAt = clampText(coords?.capturedAt || nowIso, 60);
    const beforeMs = task.beforeCapturedAt ? Date.parse(task.beforeCapturedAt) : Date.now();
    const afterMs = Date.parse(capturedAt) || Date.now();
    const durationMinutes = Math.max(1, Math.round((afterMs - beforeMs) / 60000));

    task.status = 'pending_verification';
    task.afterPhotoUrl = clampText(photoUrl, 500);
    task.afterPhotoMeta = clampText(
      `${lat.toFixed(5)}, ${lng.toFixed(5)} · ${distanceMeters}m from site · hash:${String(sha256 || '').slice(0, 8)}`,
      300,
    );
    task.afterCapturedAt = capturedAt;
    task.afterLat = lat;
    task.afterLng = lng;
    task.afterDistanceMeters = Math.max(0, distanceMeters);
    task.workerNotes = clampText(workerNotes, 600);
    task.durationMinutes = clampNumber(durationMinutes, 1, 100000);
    task.updatedAt = nowIso;

    recordGpsInternal(db, {
      uid: req.authUid!,
      displayName: req.authProfile!.displayName,
      lat,
      lng,
      accuracyMeters: clampNumber(coords?.accuracyMeters ?? 15, 0, 100000),
      taskId: task.id,
      eventType: 'after_proof',
    });

    addNotification(db, {
      recipientUid: 'ADMIN_BROADCAST',
      category: 'proof_submitted',
      title: 'Before/After Proof Ready for Audit',
      message: `${req.authProfile!.displayName} submitted Before & After photos for "${task.title}". Verify to release ₹${task.payoutInr}.`,
      taskId: task.id,
    });

    saveDb(db);
    res.json({ ok: true, task });
  });

  app.post('/api/tasks/:id/pay', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (!isOpsRole(req.authProfile!.role) && task.createdByUid !== req.authUid!) {
      res.status(403).json({ error: 'Only the customer who booked this job can make this payment.' });
      return;
    }
    if (task.status === 'approved_paid' || task.paymentStatus === 'released') {
      res.status(400).json({ error: 'This booking has already been settled and paid out.' });
      return;
    }

    const rawMethod = String(req.body?.method || 'upi');
    const method =
      rawMethod === 'card' || rawMethod === 'netbanking' || rawMethod === 'cash_on_proof'
        ? rawMethod
        : 'upi';
    const paymentMeta = clampText(req.body?.paymentMeta || '', 120);
    const escrowFeeInr = method === 'cash_on_proof' ? 0 : Math.round(task.payoutInr * 0.05);
    const paidAmountInr = task.payoutInr + escrowFeeInr;
    const txRef = `KP-ESC-${Date.now().toString(36).toUpperCase()}`;
    const nowIso = new Date().toISOString();

    task.paymentStatus = 'escrow_paid';
    task.paymentMethod = method;
    task.paymentTxRef = txRef;
    task.paymentMeta =
      paymentMeta ||
      (method === 'upi'
        ? 'UPI Escrow'
        : method === 'card'
          ? 'Card Payment'
          : method === 'netbanking'
            ? 'Net Banking'
            : 'Cash After Proof');
    task.paidAmountInr = paidAmountInr;
    task.escrowFeeInr = escrowFeeInr;
    task.paidAt = nowIso;
    task.updatedAt = nowIso;

    addNotification(db, {
      recipientUid: task.assignedToUid,
      category: 'payout_released',
      title: `Escrow Payment Secured · ₹${task.payoutInr}`,
      message: `${req.authProfile!.displayName} secured payment for "${task.title}" (${txRef}). Upload Before & After proof to receive payout.`,
      taskId: task.id,
    });
    addNotification(db, {
      recipientUid: 'ADMIN_BROADCAST',
      category: 'payout_released',
      title: `Customer Paid Escrow · ₹${paidAmountInr}`,
      message: `${req.authProfile!.displayName} paid via ${method.toUpperCase()} for "${task.title}" (${txRef}).`,
      taskId: task.id,
    });

    saveDb(db);
    res.json({ ok: true, txRef, paidAmountInr, escrowFeeInr, task });
  });

  app.post('/api/tasks/:id/approve', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    if (!task.beforePhotoUrl || !task.afterPhotoUrl) {
      res.status(400).json({ error: 'Both Before and After work photos are required before releasing payment.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const txRef = `KP-PAY-${Date.now().toString(36).toUpperCase()}`;
    const payoutId = sanitizeId(`pay_${task.id}_${Date.now()}`);

    task.status = 'approved_paid';
    task.paymentStatus = 'released';
    task.reviewNotes = clampText(
      req.body?.reviewNotes || 'Before/After work verified on-site. Payment released.',
      600,
    );
    task.verifiedByUid = req.authUid!;
    task.verifiedAt = nowIso;
    task.payoutTxRef = txRef;
    task.updatedAt = nowIso;

    db.payouts[payoutId] = {
      id: payoutId,
      taskId: task.id,
      taskTitle: task.title,
      workerUid: task.assignedToUid,
      workerName: task.assignedToName,
      amountInr: task.payoutInr,
      txRef,
      approvedByUid: req.authUid!,
      status: 'released',
      createdAt: nowIso,
    };

    addNotification(db, {
      recipientUid: task.assignedToUid,
      category: 'payout_released',
      title: `Payment Released · ₹${task.payoutInr}`,
      message: `Your Before & After proof for "${task.title}" was approved. Tx Ref: ${txRef}.`,
      taskId: task.id,
    });

    saveDb(db);
    res.json({ ok: true, txRef });
  });

  app.post('/api/tasks/:id/reject', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    const taskId = sanitizeId(req.params.id);
    const task = db.tasks[taskId];
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    const notes = clampText(req.body?.reviewNotes, 600);
    if (!notes) {
      res.status(400).json({ error: 'Please provide a clear rejection reason for the worker.' });
      return;
    }
    const nowIso = new Date().toISOString();
    task.status = 'rejected_reupload';
    task.reviewNotes = notes;
    task.verifiedByUid = req.authUid!;
    task.verifiedAt = nowIso;
    task.updatedAt = nowIso;

    addNotification(db, {
      recipientUid: task.assignedToUid,
      category: 'proof_rejected',
      title: 'Photo Proof Re-Upload Requested',
      message: `Admin requested clearer proof for "${task.title}": ${clampText(notes, 160)}`,
      taskId: task.id,
    });

    saveDb(db);
    res.json({ ok: true, task });
  });

  // ── Notifications ──────────────────────────────────────────────────────

  app.post('/api/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
    const db = getDb();
    const notif = db.notifications[sanitizeId(req.params.id)];
    if (!notif) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    if (!isOpsRole(req.authProfile!.role) && notif.recipientUid !== req.authUid!) {
      res.status(403).json({ error: 'Not authorized to update this notification.' });
      return;
    }
    notif.read = true;
    saveDb(db);
    res.json({ ok: true });
  });

  // ── Admin Controls ─────────────────────────────────────────────────────

  app.post('/api/admin/workers/verify', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    const pro = req.body?.pro;
    const uid = sanitizeId(pro?.uid);
    if (!uid) {
      res.status(400).json({ error: 'Worker ID is required.' });
      return;
    }
    const existing = db.workerProfiles[uid];
    const nowIso = new Date().toISOString();
    db.workerProfiles[uid] = {
      uid,
      displayName: clampText(pro?.displayName || existing?.displayName, 100) || 'Field Specialist',
      initials: clampText(pro?.initials || existing?.initials, 4) || 'KP',
      category: coerceCategory(pro?.category || existing?.category),
      specialty: clampText(pro?.specialty || existing?.specialty, 80) || 'Field Specialist',
      area: clampText(pro?.area || existing?.area, 80) || 'Gurugram',
      bio: clampText(pro?.bio || existing?.bio, 320) || 'Verified KaamProof specialist.',
      hourlyRateInr: clampNumber(pro?.hourlyRateInr ?? existing?.hourlyRateInr ?? 500, 0, 100000),
      rating: clampNumber(pro?.rating ?? existing?.rating ?? 4.8, 0, 5),
      reviewsCount: clampNumber(pro?.reviewsCount ?? existing?.reviewsCount ?? 1, 0, 1000000),
      available: Boolean(pro?.available ?? existing?.available ?? true),
      verified: Boolean(req.body?.verified),
      avatarBg: existing?.avatarBg || pro?.avatarBg || '#1d8a7e',
      sampleBeforeUrl: existing?.sampleBeforeUrl || pro?.sampleBeforeUrl || SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: existing?.sampleAfterUrl || pro?.sampleAfterUrl || SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    };
    saveDb(db);
    res.json({ ok: true, workerProfile: db.workerProfiles[uid] });
  });

  app.post('/api/admin/workers/availability', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    const pro = req.body?.pro;
    const uid = sanitizeId(pro?.uid);
    if (!uid) {
      res.status(400).json({ error: 'Worker ID is required.' });
      return;
    }
    const existing = db.workerProfiles[uid];
    const nowIso = new Date().toISOString();
    db.workerProfiles[uid] = {
      uid,
      displayName: clampText(pro?.displayName || existing?.displayName, 100) || 'Field Specialist',
      initials: clampText(pro?.initials || existing?.initials, 4) || 'KP',
      category: coerceCategory(pro?.category || existing?.category),
      specialty: clampText(pro?.specialty || existing?.specialty, 80) || 'Field Specialist',
      area: clampText(pro?.area || existing?.area, 80) || 'Gurugram',
      bio: clampText(pro?.bio || existing?.bio, 320) || 'Verified KaamProof specialist.',
      hourlyRateInr: clampNumber(pro?.hourlyRateInr ?? existing?.hourlyRateInr ?? 500, 0, 100000),
      rating: clampNumber(pro?.rating ?? existing?.rating ?? 4.8, 0, 5),
      reviewsCount: clampNumber(pro?.reviewsCount ?? existing?.reviewsCount ?? 1, 0, 1000000),
      available: Boolean(req.body?.available),
      verified: Boolean(pro?.verified ?? existing?.verified ?? false),
      avatarBg: existing?.avatarBg || pro?.avatarBg || '#1d8a7e',
      sampleBeforeUrl: existing?.sampleBeforeUrl || pro?.sampleBeforeUrl || SAMPLE_PANEL_BEFORE,
      sampleAfterUrl: existing?.sampleAfterUrl || pro?.sampleAfterUrl || SAMPLE_PANEL_AFTER,
      updatedAt: nowIso,
    };
    saveDb(db);
    res.json({ ok: true, workerProfile: db.workerProfiles[uid] });
  });

  app.post('/api/admin/users/:uid/role', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const db = getDb();
    const targetUid = sanitizeId(req.params.uid);
    const target = db.users[targetUid];
    if (!target) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    const newRole = req.body?.newRole as UserRole;
    if (!VALID_ROLES.has(newRole)) {
      res.status(400).json({ error: 'Invalid role.' });
      return;
    }
    target.role = newRole;
    target.active = Boolean(req.body?.active ?? target.active);
    target.hourlyRateInr = clampNumber(req.body?.hourlyRateInr ?? target.hourlyRateInr, 0, 100000);
    target.department = clampText(req.body?.department || target.department, 80) || 'Field Operations';
    target.updatedAt = new Date().toISOString();
    saveDb(db);
    res.json({ ok: true, user: target });
  });

  app.post('/api/admin/users/:uid/reset-password', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const db = getDb();
    const targetUid = sanitizeId(req.params.uid);
    const account = db.accounts[targetUid];
    if (!account) {
      res.status(404).json({ error: 'No login account found for this user.' });
      return;
    }
    const newPassword = String(req.body?.newPassword ?? '');
    if (newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }
    account.passwordHash = hashPassword(newPassword);
    saveDb(db);
    res.json({ ok: true, message: 'Password updated for user.' });
  });

  app.post('/api/admin/users/onboard', requireAuth, requireAdmin, (req: AuthRequest, res) => {
    const body = req.body ?? {};
    const db = getDb();
    const cleanName = clampText(body.displayName, 100);
    if (!cleanName) {
      res.status(400).json({ error: 'Display name is required.' });
      return;
    }
    const role: UserRole = VALID_ROLES.has(body.role) ? body.role : 'worker';
    const uid = sanitizeId(
      `emp_${cleanName.toLowerCase().replace(/\s+/g, '_')}_${Date.now().toString(36)}`,
    );
    const nowIso = new Date().toISOString();
    const empCode =
      role === 'customer'
        ? `CUST-${Math.floor(1000 + Math.random() * 9000)}`
        : `KP-${Math.floor(1000 + Math.random() * 9000)}`;
    const rate = role === 'customer' ? 0 : clampNumber(body.hourlyRateInr ?? 450, 0, 100000);
    const dept =
      clampText(body.department, 80) ||
      (role === 'customer' ? 'Customer Account' : 'Field Maintenance');

    db.users[uid] = {
      uid,
      displayName: cleanName,
      role,
      department: dept,
      active: true,
      hourlyRateInr: rate,
      avatarColor: role === 'customer' ? '#eb6a48' : '#1d8a7e',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.privateInfo[uid] = {
      uid,
      email: clampText(body.email, 200),
      phone: clampText(body.phone, 30),
      upiId: clampText(body.upiId, 100) || (role === 'customer' ? 'Customer UPI' : 'Not added'),
      employeeCode: empCode,
      emergencyContact: clampText(body.area || '', 120),
      updatedAt: nowIso,
    };

    if (role !== 'customer') {
      db.workerProfiles[uid] = {
        uid,
        displayName: cleanName,
        initials: makeInitials(cleanName),
        category: coerceCategory(body.category || 'Repairs'),
        specialty: dept,
        area: clampText(body.area || 'Gurugram', 80),
        bio: 'Verified KaamProof field specialist providing GPS check-in and Before/After photo documentation.',
        hourlyRateInr: rate,
        rating: 4.8,
        reviewsCount: 1,
        available: true,
        verified: true,
        avatarBg: '#1d8a7e',
        sampleBeforeUrl: SAMPLE_PANEL_BEFORE,
        sampleAfterUrl: SAMPLE_PANEL_AFTER,
        updatedAt: nowIso,
      };
    }

    saveDb(db);
    res.status(201).json({ uid });
  });

  app.get('/api/admin/users/:uid/private', requireAuth, (req: AuthRequest, res) => {
    const targetUid = sanitizeId(req.params.uid);
    if (!isOpsRole(req.authProfile!.role) && targetUid !== req.authUid!) {
      res.status(403).json({ error: 'Not authorized to read private contact details.' });
      return;
    }
    const db = getDb();
    res.json({ privateInfo: db.privateInfo[targetUid] ?? null });
  });

  app.post('/api/admin/rules/:id', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    const ruleId = sanitizeId(req.params.id);
    const existing = db.automationRules[ruleId];
    const incoming = req.body?.rule ?? {};
    const nowIso = new Date().toISOString();
    db.automationRules[ruleId] = {
      id: ruleId,
      name: clampText(existing?.name || incoming.name, 160) || 'Automation Rule',
      trigger: existing?.trigger || incoming.trigger || 'on_proof_submit',
      enabled: Boolean(req.body?.enabled),
      thresholdValue: clampNumber(req.body?.thresholdValue ?? 0, 0, 100000),
      channel: existing?.channel || incoming.channel || 'in_app_admin',
      updatedByUid: req.authUid!,
      updatedAt: nowIso,
    };
    saveDb(db);
    res.json({ ok: true, rule: db.automationRules[ruleId] });
  });

  app.post('/api/admin/seed', requireAuth, requireOps, (req: AuthRequest, res) => {
    const db = getDb();
    seedDemoRecordsIntoDb(db, req.authUid!, req.authProfile!.displayName);
    res.json({ ok: true });
  });

  // ── AI Chatbot (Server-Side Gemini Interactions API) ───────────────────

  app.post('/api/chat', async (req, res) => {
    try {
      const rawMessages = req.body?.messages;
      if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
        res.status(400).json({ error: 'Please enter a message to ask the assistant.' });
        return;
      }

      const cleaned = rawMessages
        .slice(-16)
        .map((m: { role?: unknown; text?: unknown }) => ({
          role: m?.role === 'assistant' ? 'assistant' : 'user',
          text: clampText(m?.text, 2000),
        }))
        .filter((m) => m.text.length > 0);

      if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please type a question before sending.' });
        return;
      }

      const ai = getGeminiClient();

      const input =
        cleaned.length === 1
          ? cleaned[0].text
          : cleaned.map((m) =>
              m.role === 'user'
                ? { type: 'user_input' as const, content: [{ type: 'text' as const, text: m.text }] }
                : { type: 'model_output' as const, content: [{ type: 'text' as const, text: m.text }] },
            );

      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input,
          system_instruction: CHAT_SYSTEM_INSTRUCTION,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
      } catch (primaryErr) {
        const msg = primaryErr instanceof Error ? primaryErr.message : '';
        if (msg.includes('NOT_FOUND') || msg.includes('404')) {
          interaction = await ai.interactions.create({
            model: 'gemini-helium',
            input,
            system_instruction: CHAT_SYSTEM_INSTRUCTION,
            generation_config: { thinking_level: 'minimal' },
            store: false,
          });
        } else {
          throw primaryErr;
        }
      }

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({ error: 'The assistant returned an empty response. Please try again.' });
        return;
      }

      res.json({ reply });
    } catch (err) {
      const statusCode =
        typeof err === 'object' && err !== null && 'statusCode' in err
          ? Number((err as { statusCode?: number }).statusCode) || 500
          : typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: number }).status) || 500
            : 500;
      const rawMsg = err instanceof Error ? err.message : 'Unable to reach AI assistant.';
      let friendlyMsg = rawMsg;

      if (statusCode === 403 || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
        friendlyMsg = 'Gemini API key issue detected. Please check your key in Settings > Secrets.';
      } else if (statusCode === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
        friendlyMsg = 'Too many requests right now. Please wait a few seconds and try again.';
      }

      console.error('Chat API error:', rawMsg);
      res.status(statusCode >= 400 && statusCode < 600 ? statusCode : 500).json({ error: friendlyMsg });
    }
  });

  // ── File Upload (Before/After Proof Photos) ────────────────────────────

  app.post('/api/uploads/proof', (req, res) => {
    try {
      const { imageBase64, taskId, phase, workerUid } = req.body ?? {};
      if (typeof imageBase64 !== 'string' || !imageBase64.startsWith('data:image/')) {
        res.status(400).json({ error: 'Invalid image data payload.' });
        return;
      }

      const match = imageBase64.match(/^data:(image\/(jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Only JPEG, PNG, and WebP images are supported.' });
        return;
      }

      const ext = match[2] === 'jpeg' ? 'jpg' : match[2];
      const buffer = Buffer.from(match[3], 'base64');
      if (buffer.byteLength === 0 || buffer.byteLength > 8 * 1024 * 1024) {
        res.status(400).json({ error: 'Image file must be under 8 MB.' });
        return;
      }

      const safeTask = sanitizeSegment(taskId) || 'task';
      const safePhase = phase === 'after' ? 'after' : 'before';
      const safeUid = sanitizeSegment(workerUid) || 'worker';
      const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
      const filename = `${safeTask}_${safePhase}_${safeUid}_${Date.now()}_${sha256.slice(0, 8)}.${ext}`;
      const filepath = path.resolve(UPLOADS_DIR, filename);

      if (!filepath.startsWith(UPLOADS_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      fs.writeFileSync(filepath, buffer);

      res.json({
        url: `/uploads/proofs/${filename}`,
        sha256,
        sizeBytes: buffer.byteLength,
        uploadedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Failed to store proof photo.' });
    }
  });

  // ── CSV / JSON Report Export ───────────────────────────────────────────

  app.post('/api/reports/export', (req, res) => {
    try {
      const { format, filenamePrefix, rows } = req.body ?? {};
      if (!Array.isArray(rows)) {
        res.status(400).json({ error: 'Rows array is required for report export.' });
        return;
      }

      const prefix = sanitizeSegment(filenamePrefix) || 'kaamproof-report';
      const stamp = new Date().toISOString().slice(0, 10);

      if (format === 'json') {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', `attachment; filename="${prefix}-${stamp}.json"`);
        res.send(JSON.stringify({ exportedAt: new Date().toISOString(), count: rows.length, rows }, null, 2));
        return;
      }

      const headers = rows.length > 0 ? Object.keys(rows[0] as Record<string, unknown>) : ['message'];
      const csvLines = [headers.map(escapeCsvCell).join(',')];
      for (const row of rows) {
        const record = row as Record<string, unknown>;
        csvLines.push(headers.map((key) => escapeCsvCell(record[key])).join(','));
      }
      const csvContent = csvLines.join('\r\n');

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${prefix}-${stamp}.csv"`);
      res.send(csvContent);
    } catch (err) {
      console.error('Export error:', err);
      res.status(500).json({ error: 'Failed to generate report.' });
    }
  });

  // Return clean JSON 404 for unknown API endpoints instead of SPA HTML
  app.all('/api/*', (req, res) => {
    res.status(404).json({ error: `API route not found: ${req.method} ${req.path}` });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(503).send('Build output missing. Run "npm run build" before starting in production.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`KaamProof server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KaamProof server:', err);
  process.exit(1);
});
