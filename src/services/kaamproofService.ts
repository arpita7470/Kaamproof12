import { apiRequest, notifyWorkspaceChanged } from '../api/client';
import type {
  AutomationRule,
  FieldTask,
  LiveCoordinates,
  ProCategory,
  TaskPriority,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WorkerLocation,
  WorkerReview,
  WorkerShowcaseProfile,
} from '../types';

export const SAMPLE_PANEL_BEFORE = '/src/assets/images/proof_panel_before_1795033968174.jpg';
export const SAMPLE_PANEL_AFTER = '/src/assets/images/proof_panel_after_1795033969537.jpg';
export const SAMPLE_SOLAR_BEFORE = '/src/assets/images/proof_solar_before_1795033969475.jpg';
export const SAMPLE_SOLAR_AFTER = '/src/assets/images/proof_solar_after_1795033969437.jpg';

export const DEFAULT_SHOWCASE_PROS: WorkerShowcaseProfile[] = [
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
  },
];

export const DEFAULT_SHOWCASE_REVIEWS: WorkerReview[] = [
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

export const DEFAULT_DEMO_LOCATIONS: WorkerLocation[] = [
  {
    uid: 'pro_arjun_mehta',
    displayName: 'Arjun Mehta',
    lat: 28.4638,
    lng: 77.0819,
    accuracyMeters: 11,
    activeTaskId: 'demo_site_sushant',
    activeSiteName: 'Sushant Lok Phase I · Block B',
    distanceToSiteMeters: 34,
    geofenceStatus: 'on_site',
    updatedAt: new Date().toISOString(),
  },
  {
    uid: 'pro_neha_yadav',
    displayName: 'Neha Yadav',
    lat: 28.4258,
    lng: 77.1011,
    accuracyMeters: 9,
    activeTaskId: 'demo_site_sec56',
    activeSiteName: 'Sector 56 Enclave',
    distanceToSiteMeters: 18,
    geofenceStatus: 'on_site',
    updatedAt: new Date().toISOString(),
  },
  {
    uid: 'pro_priya_nair',
    displayName: 'Priya Nair',
    lat: 28.4912,
    lng: 77.0865,
    accuracyMeters: 16,
    activeTaskId: 'demo_site_cyberhub',
    activeSiteName: 'DLF CyberHub Rooftop',
    distanceToSiteMeters: 420,
    geofenceStatus: 'en_route',
    updatedAt: new Date().toISOString(),
  },
  {
    uid: 'pro_vikram_sharma',
    displayName: 'Vikram Sharma',
    lat: 28.4455,
    lng: 77.0992,
    accuracyMeters: 14,
    activeTaskId: 'demo_site_golfcourse',
    activeSiteName: 'Golf Course Rd Towers',
    distanceToSiteMeters: 92,
    geofenceStatus: 'on_site',
    updatedAt: new Date().toISOString(),
  },
];

export async function submitWorkerReview(params: {
  workerUid: string;
  workerName: string;
  authorUid: string;
  authorName: string;
  rating: number;
  workQualityTag: string;
  comment: string;
  taskId?: string;
}): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/reviews', {
    method: 'POST',
    body: params,
  });
  notifyWorkspaceChanged();
  return res.id;
}

export async function createQuickSelfProofTask(params: {
  uid: string;
  displayName: string;
  title: string;
  category: string;
  siteName: string;
  payoutInr: number;
  lat: number;
  lng: number;
}): Promise<string> {
  return createFieldTask({
    title: params.title,
    description: 'Worker-initiated field job requiring GPS check-in and Before/After work photos.',
    category: params.category,
    siteName: params.siteName || 'Field Service Site',
    siteAddress: `${params.siteName || 'Gurugram Site'} (${params.lat.toFixed(4)}, ${params.lng.toFixed(4)})`,
    targetLat: params.lat,
    targetLng: params.lng,
    geofenceMeters: 500,
    assignedToUid: params.uid,
    assignedToName: params.displayName,
    createdByUid: params.uid,
    priority: 'high',
    payoutInr: params.payoutInr,
    dueDate: new Date().toISOString().slice(0, 10),
  });
}

export async function uploadProofImageToServer(params: {
  imageBase64: string;
  taskId: string;
  phase: 'before' | 'after';
  workerUid: string;
}): Promise<{ url: string; sha256: string; sizeBytes: number; uploadedAt: string }> {
  try {
    const res = await fetch('/api/uploads/proof', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const isJson = (res.headers.get('content-type') || '').includes('application/json');
    if (isJson) {
      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(errBody.error || 'Failed to upload proof photo to server.');
      }
      return (await res.json()) as {
        url: string;
        sha256: string;
        sizeBytes: number;
        uploadedAt: string;
      };
    }
  } catch (err) {
    if (err instanceof Error && err.message && !err.message.toLowerCase().includes('fetch')) {
      throw err;
    }
  }

  // Fallback for static-only hosts where /api/uploads/proof is unavailable
  let sha256 = Date.now().toString(16);
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(params.imageBase64));
    sha256 = Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  return {
    url: params.imageBase64,
    sha256,
    sizeBytes: Math.round((params.imageBase64.length * 3) / 4),
    uploadedAt: new Date().toISOString(),
  };
}

export async function triggerServerReportExport(
  format: 'csv' | 'json',
  filenamePrefix: string,
  rows: Record<string, unknown>[],
): Promise<void> {
  let blob: Blob | null = null;
  try {
    const res = await fetch('/api/reports/export', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ format, filenamePrefix, rows }),
    });
    const ct = res.headers.get('content-type') || '';
    if (res.ok && !ct.includes('text/html')) {
      blob = await res.blob();
    }
  } catch {
    // Fall through to client-side download
  }

  if (!blob) {
    if (format === 'json') {
      blob = new Blob(
        [JSON.stringify({ exportedAt: new Date().toISOString(), count: rows.length, rows }, null, 2)],
        { type: 'application/json;charset=utf-8' },
      );
    } else {
      const headers = rows.length > 0 ? Object.keys(rows[0]) : ['message'];
      const esc = (v: unknown) => {
        const s = v === null || v === undefined ? '' : String(v);
        return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const lines = [headers.map(esc).join(',')];
      for (const r of rows) lines.push(headers.map((h) => esc(r[h])).join(','));
      blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    }
  }

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export async function saveWorkerRegistrationProfile(params: {
  uid: string;
  displayName: string;
  category: ProCategory;
  specialty: string;
  area: string;
  bio: string;
  hourlyRateInr: number;
  available: boolean;
  email: string;
  phone: string;
  upiId: string;
  emergencyContact: string;
  employeeCode: string;
  existingShowcase?: WorkerShowcaseProfile | null;
}): Promise<void> {
  await apiRequest('/api/profile/worker', {
    method: 'POST',
    body: params,
  });
  notifyWorkspaceChanged();
}

export async function saveCustomerRegistrationProfile(params: {
  uid: string;
  displayName: string;
  area: string;
  email: string;
  phone: string;
}): Promise<void> {
  await apiRequest('/api/profile/customer', {
    method: 'POST',
    body: params,
  });
  notifyWorkspaceChanged();
}

export async function adminToggleWorkerVerified(
  pro: WorkerShowcaseProfile,
  verified: boolean,
): Promise<void> {
  await apiRequest('/api/admin/workers/verify', {
    method: 'POST',
    body: { pro, verified },
  });
  notifyWorkspaceChanged();
}

export async function adminSetWorkerAvailability(
  pro: WorkerShowcaseProfile,
  available: boolean,
): Promise<void> {
  await apiRequest('/api/admin/workers/availability', {
    method: 'POST',
    body: { pro, available },
  });
  notifyWorkspaceChanged();
}

export async function markNotificationRead(notifId: string): Promise<void> {
  await apiRequest(`/api/notifications/${encodeURIComponent(notifId)}/read`, {
    method: 'POST',
  });
  notifyWorkspaceChanged();
}

export async function createFieldTask(params: {
  title: string;
  description: string;
  category: string;
  siteName: string;
  siteAddress: string;
  targetLat: number;
  targetLng: number;
  geofenceMeters: number;
  assignedToUid: string;
  assignedToName: string;
  createdByUid: string;
  priority: TaskPriority;
  payoutInr: number;
  dueDate: string;
}): Promise<string> {
  const res = await apiRequest<{ id: string }>('/api/tasks', {
    method: 'POST',
    body: params,
  });
  notifyWorkspaceChanged();
  return res.id;
}

export async function deleteFieldTask(taskId: string): Promise<void> {
  await apiRequest(`/api/tasks/${encodeURIComponent(taskId)}`, {
    method: 'DELETE',
  });
  notifyWorkspaceChanged();
}

export async function recordWorkerGpsPing(params: {
  uid: string;
  displayName: string;
  coords: LiveCoordinates;
  activeTask?: FieldTask | null;
  eventType: 'check_in' | 'before_proof' | 'after_proof' | 'periodic_ping';
}): Promise<{ distanceMeters: number; withinGeofence: boolean }> {
  const res = await apiRequest<{ distanceMeters: number; withinGeofence: boolean }>(
    '/api/gps/ping',
    {
      method: 'POST',
      body: {
        coords: params.coords,
        activeTaskId: params.activeTask?.id,
        eventType: params.eventType,
      },
    },
  );
  notifyWorkspaceChanged();
  return res;
}

export async function submitBeforePhotoProof(params: {
  task: FieldTask;
  workerUid: string;
  workerName: string;
  photoUrl: string;
  sha256: string;
  coords: LiveCoordinates;
}): Promise<void> {
  await apiRequest(`/api/tasks/${encodeURIComponent(params.task.id)}/before-proof`, {
    method: 'POST',
    body: {
      photoUrl: params.photoUrl,
      sha256: params.sha256,
      coords: params.coords,
    },
  });
  notifyWorkspaceChanged();
}

export async function submitAfterPhotoProof(params: {
  task: FieldTask;
  workerUid: string;
  workerName: string;
  photoUrl: string;
  sha256: string;
  coords: LiveCoordinates;
  workerNotes: string;
}): Promise<void> {
  await apiRequest(`/api/tasks/${encodeURIComponent(params.task.id)}/after-proof`, {
    method: 'POST',
    body: {
      photoUrl: params.photoUrl,
      sha256: params.sha256,
      coords: params.coords,
      workerNotes: params.workerNotes,
    },
  });
  notifyWorkspaceChanged();
}

export async function payForTaskEscrow(params: {
  taskId: string;
  method: 'upi' | 'card' | 'netbanking' | 'cash_on_proof';
  paymentMeta: string;
}): Promise<{ txRef: string; paidAmountInr: number; escrowFeeInr: number }> {
  const res = await apiRequest<{
    txRef: string;
    paidAmountInr: number;
    escrowFeeInr: number;
  }>(`/api/tasks/${encodeURIComponent(params.taskId)}/pay`, {
    method: 'POST',
    body: {
      method: params.method,
      paymentMeta: params.paymentMeta,
    },
  });
  notifyWorkspaceChanged();
  return res;
}

export async function approveTaskAndReleasePayout(params: {
  task: FieldTask;
  adminUid: string;
  reviewNotes: string;
}): Promise<string> {
  const res = await apiRequest<{ txRef: string }>(
    `/api/tasks/${encodeURIComponent(params.task.id)}/approve`,
    {
      method: 'POST',
      body: { reviewNotes: params.reviewNotes },
    },
  );
  notifyWorkspaceChanged();
  return res.txRef;
}

export async function rejectTaskProof(params: {
  task: FieldTask;
  adminUid: string;
  reviewNotes: string;
}): Promise<void> {
  await apiRequest(`/api/tasks/${encodeURIComponent(params.task.id)}/reject`, {
    method: 'POST',
    body: { reviewNotes: params.reviewNotes },
  });
  notifyWorkspaceChanged();
}

export async function adminUpdateUserRole(params: {
  targetUser: UserProfile;
  newRole: UserRole;
  active: boolean;
  hourlyRateInr: number;
  department: string;
  adminUid: string;
}): Promise<void> {
  await apiRequest(`/api/admin/users/${encodeURIComponent(params.targetUser.uid)}/role`, {
    method: 'POST',
    body: {
      newRole: params.newRole,
      active: params.active,
      hourlyRateInr: params.hourlyRateInr,
      department: params.department,
    },
  });
  notifyWorkspaceChanged();
}

export async function adminOnboardWorker(params: {
  displayName: string;
  department: string;
  role: UserRole;
  hourlyRateInr: number;
  email: string;
  phone: string;
  upiId: string;
  adminUid: string;
  category?: ProCategory;
  area?: string;
}): Promise<string> {
  const res = await apiRequest<{ uid: string }>('/api/admin/users/onboard', {
    method: 'POST',
    body: params,
  });
  notifyWorkspaceChanged();
  return res.uid;
}

export async function fetchUserPrivateInfo(uid: string): Promise<UserPrivateInfo | null> {
  const res = await apiRequest<{ privateInfo: UserPrivateInfo | null }>(
    `/api/admin/users/${encodeURIComponent(uid)}/private`,
  );
  return res.privateInfo;
}

export async function updateAutomationRule(params: {
  rule: AutomationRule;
  enabled: boolean;
  thresholdValue: number;
  adminUid: string;
}): Promise<void> {
  await apiRequest(`/api/admin/rules/${encodeURIComponent(params.rule.id)}`, {
    method: 'POST',
    body: {
      rule: params.rule,
      enabled: params.enabled,
      thresholdValue: params.thresholdValue,
    },
  });
  notifyWorkspaceChanged();
}

export async function seedSampleOperationsData(
  _adminUid: string,
  _adminName: string,
): Promise<void> {
  await apiRequest('/api/admin/seed', {
    method: 'POST',
  });
  notifyWorkspaceChanged();
}
