export type UserRole = 'admin' | 'supervisor' | 'worker' | 'customer';

export type AuthModalMode = 'signin' | 'signup';
export type AccountSignupType = 'customer' | 'worker';

export type TaskStatus =
  | 'assigned'
  | 'in_progress'
  | 'pending_verification'
  | 'approved_paid'
  | 'rejected_reupload';

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';

export type GeofenceStatus = 'on_site' | 'en_route' | 'out_of_zone';

export type ProCategory = 'Cooling' | 'Home care' | 'Repairs' | 'Moving';

export interface UserProfile {
  uid: string;
  displayName: string;
  role: UserRole;
  department: string;
  active: boolean;
  hourlyRateInr: number;
  avatarColor?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerShowcaseProfile {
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
  updatedAt?: unknown;
}

export interface UserPrivateInfo {
  uid: string;
  email: string;
  phone: string;
  upiId: string;
  employeeCode: string;
  emergencyContact?: string;
  updatedAt?: unknown;
}

export interface FieldTask {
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
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface WorkerLocation {
  uid: string;
  displayName: string;
  lat: number;
  lng: number;
  accuracyMeters: number;
  activeTaskId?: string;
  activeSiteName?: string;
  distanceToSiteMeters?: number;
  geofenceStatus: GeofenceStatus;
  updatedAt?: unknown;
}

export interface GpsLog {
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
  createdAt?: unknown;
}

export interface PayoutLedger {
  id: string;
  taskId: string;
  taskTitle: string;
  workerUid: string;
  workerName: string;
  amountInr: number;
  txRef: string;
  approvedByUid: string;
  status: 'released';
  createdAt?: unknown;
}

export interface NotificationItem {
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
  createdAt?: unknown;
}

export interface AutomationRule {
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
  updatedAt?: unknown;
}

export interface WorkerReview {
  id: string;
  workerUid: string;
  workerName: string;
  authorUid: string;
  authorName: string;
  rating: number;
  workQualityTag: string;
  comment: string;
  taskId?: string;
  createdAt?: unknown;
}

export interface LiveCoordinates {
  lat: number;
  lng: number;
  accuracyMeters: number;
  capturedAt: string;
  source?: 'device_gps' | 'site_fallback';
}
