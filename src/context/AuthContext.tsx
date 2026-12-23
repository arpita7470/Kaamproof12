import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  getStoredToken,
  notifyWorkspaceChanged,
  setStoredToken,
  subscribeWorkspaceRefresh,
} from '../api/client';
import {
  DEFAULT_SHOWCASE_PROS,
  DEFAULT_SHOWCASE_REVIEWS,
} from '../services/kaamproofService';
import type {
  AccountSignupType,
  AuthModalMode,
  AutomationRule,
  FieldTask,
  GpsLog,
  NotificationItem,
  PayoutLedger,
  ProCategory,
  UserPrivateInfo,
  UserProfile,
  UserRole,
  WorkerLocation,
  WorkerReview,
  WorkerShowcaseProfile,
} from '../types';
import {
  formatAuthError,
  isValidEmailFormat,
  timestampToMs,
} from '../utils/validation';

export interface AuthUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}

export interface AuthSignInOptions {
  mode: AuthModalMode;
  accountType: AccountSignupType;
  displayName?: string;
  phone?: string;
  area?: string;
  category?: ProCategory;
  specialty?: string;
  hourlyRateInr?: number;
  upiId?: string;
}

interface WorkspacePayload {
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
  users: UserProfile[];
  tasks: FieldTask[];
  workerLocations: WorkerLocation[];
  gpsLogs: GpsLog[];
  payouts: PayoutLedger[];
  notifications: NotificationItem[];
  automationRules: AutomationRule[];
  workerProfiles: WorkerShowcaseProfile[];
  workerReviews: WorkerReview[];
}

interface AuthResponse {
  token: string;
  user: AuthUser;
  profile: UserProfile;
  privateInfo: UserPrivateInfo | null;
}

interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  showcasePros: WorkerShowcaseProfile[];
  myShowcasePro: WorkerShowcaseProfile | null;
  reviews: WorkerReview[];
  authReady: boolean;
  signingIn: boolean;
  effectiveRole: UserRole;
  isRealAdmin: boolean;
  previewAsWorker: boolean;
  setPreviewAsWorker: (v: boolean) => void;
  signInWithEmail: (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ) => Promise<boolean>;
  signUpWithEmail: (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ) => Promise<boolean>;
  sendPasswordReset: (email: string) => Promise<{ ok: boolean; message: string }>;
  retryProfileSync: () => Promise<boolean>;
  switchCustomerWorkerRole: (targetType: AccountSignupType) => Promise<void>;
  clearAuthError: () => void;
  logout: () => Promise<void>;
  tasks: FieldTask[];
  users: UserProfile[];
  workerLocations: WorkerLocation[];
  gpsLogs: GpsLog[];
  payouts: PayoutLedger[];
  notifications: NotificationItem[];
  automationRules: AutomationRule[];
  dataLoading: boolean;
  authError: string | null;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [privateInfo, setPrivateInfo] = useState<UserPrivateInfo | null>(null);
  const [serverPros, setServerPros] = useState<WorkerShowcaseProfile[]>([]);
  const [serverReviews, setServerReviews] = useState<WorkerReview[]>([]);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [previewAsWorker, setPreviewAsWorker] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [tasks, setTasks] = useState<FieldTask[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [workerLocations, setWorkerLocations] = useState<WorkerLocation[]>([]);
  const [gpsLogs, setGpsLogs] = useState<GpsLog[]>([]);
  const [payouts, setPayouts] = useState<PayoutLedger[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [automationRules, setAutomationRules] = useState<AutomationRule[]>([]);
  const [dataLoading, setDataLoading] = useState(false);

  const loadPublicShowcase = useCallback(async () => {
    try {
      const data = await apiRequest<{
        workerProfiles: WorkerShowcaseProfile[];
        workerReviews: WorkerReview[];
      }>('/api/public/showcase');
      setServerPros(data.workerProfiles || []);
      setServerReviews(data.workerReviews || []);
    } catch {
      // Keep default curated showcase profiles when server is temporarily unreachable
    }
  }, []);

  const loadWorkspace = useCallback(async (showSpinner = false) => {
    if (showSpinner) setDataLoading(true);
    try {
      const ws = await apiRequest<WorkspacePayload>('/api/workspace');
      setProfile(ws.profile);
      setPrivateInfo(ws.privateInfo);
      setUsers(ws.users || []);
      setTasks(ws.tasks || []);
      setWorkerLocations(ws.workerLocations || []);
      setGpsLogs(ws.gpsLogs || []);
      setPayouts(ws.payouts || []);
      setNotifications(ws.notifications || []);
      setAutomationRules(ws.automationRules || []);
      if (ws.workerProfiles) setServerPros(ws.workerProfiles);
      if (ws.workerReviews) setServerReviews(ws.workerReviews);
      setUser((prev) =>
        prev
          ? {
              ...prev,
              displayName: ws.profile.displayName,
              role: ws.profile.role,
            }
          : prev,
      );
      return true;
    } catch (err) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err
          ? Number((err as { status?: number }).status)
          : 0;
      if (status === 401) {
        setStoredToken(null);
        setUser(null);
        setProfile(null);
        setPrivateInfo(null);
      }
      return false;
    } finally {
      if (showSpinner) setDataLoading(false);
    }
  }, []);

  // Restore existing session on initial mount
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      await loadPublicShowcase();
      const hasToken = Boolean(getStoredToken());
      try {
        const me = await apiRequest<{
          user: AuthUser;
          profile: UserProfile;
          privateInfo: UserPrivateInfo | null;
        }>('/api/auth/me');
        if (!cancelled) {
          setUser(me.user);
          setProfile(me.profile);
          setPrivateInfo(me.privateInfo);
          setAuthReady(true);
          await loadWorkspace(true);
        }
      } catch {
        if (hasToken) setStoredToken(null);
        if (!cancelled) {
          setUser(null);
          setProfile(null);
          setPrivateInfo(null);
          setAuthReady(true);
        }
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, [loadPublicShowcase, loadWorkspace]);

  // Refresh workspace on mutations + gentle 12s live polling when signed in
  useEffect(() => {
    if (!authReady || !user) return;
    const unsub = subscribeWorkspaceRefresh(() => {
      void loadWorkspace(false);
    });
    const interval = window.setInterval(() => {
      void loadWorkspace(false);
    }, 12000);
    return () => {
      unsub();
      window.clearInterval(interval);
    };
  }, [authReady, user, loadWorkspace]);

  const reviews = useMemo(() => {
    const map: Record<string, WorkerReview> = {};
    for (const r of DEFAULT_SHOWCASE_REVIEWS) map[r.id] = r;
    for (const r of serverReviews) map[r.id] = r;
    return Object.values(map).sort(
      (a, b) => timestampToMs(b.createdAt) - timestampToMs(a.createdAt),
    );
  }, [serverReviews]);

  const showcasePros = useMemo(() => {
    const seen: Record<string, WorkerShowcaseProfile> = {};
    for (const pro of DEFAULT_SHOWCASE_PROS) {
      seen[pro.uid] = pro;
    }
    for (const pro of serverPros) {
      seen[pro.uid] = pro;
    }
    const extraReviewsByWorker: Record<string, WorkerReview[]> = {};
    for (const rev of serverReviews) {
      if (rev.id.startsWith('rev_demo_')) continue;
      if (!extraReviewsByWorker[rev.workerUid]) extraReviewsByWorker[rev.workerUid] = [];
      extraReviewsByWorker[rev.workerUid].push(rev);
    }
    return Object.values(seen).map((pro) => {
      const added = extraReviewsByWorker[pro.uid];
      if (!added || added.length === 0) return pro;
      const totalCount = pro.reviewsCount + added.length;
      const sumExtra = added.reduce((s, r) => s + r.rating, 0);
      const weighted =
        (pro.rating * pro.reviewsCount + sumExtra) / Math.max(1, totalCount);
      return {
        ...pro,
        rating: Number(weighted.toFixed(1)),
        reviewsCount: totalCount,
      };
    });
  }, [serverPros, serverReviews]);

  const myShowcasePro = useMemo(() => {
    if (!user) return null;
    return serverPros.find((p) => p.uid === user.uid) || null;
  }, [user, serverPros]);

  const isRealAdmin = profile?.role === 'admin';
  const isAdminOrSupervisor = isRealAdmin || profile?.role === 'supervisor';
  const effectiveRole: UserRole =
    isRealAdmin && previewAsWorker ? 'worker' : profile?.role || 'worker';

  const resolvedUsers = useMemo(
    () => (isAdminOrSupervisor ? users : profile ? [profile] : []),
    [isAdminOrSupervisor, users, profile],
  );

  const signInWithEmail = async (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ): Promise<boolean> => {
    const cleanEmail = email.trim();
    if (!isValidEmailFormat(cleanEmail)) {
      setAuthError('Please enter a valid email address (for example, name@gmail.com).');
      return false;
    }
    if (!password) {
      setAuthError('Please enter your password.');
      return false;
    }

    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await apiRequest<AuthResponse>('/api/auth/signin', {
        method: 'POST',
        body: {
          email: cleanEmail,
          password,
          accountType: options?.accountType,
          displayName: options?.displayName,
          area: options?.area,
          phone: options?.phone,
        },
      });
      setStoredToken(res.token);
      setUser(res.user);
      setProfile(res.profile);
      setPrivateInfo(res.privateInfo);
      setAuthError(null);
      await loadWorkspace(true);
      return true;
    } catch (err) {
      setAuthError(formatAuthError(err));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const signUpWithEmail = async (
    email: string,
    password: string,
    options?: AuthSignInOptions,
  ): Promise<boolean> => {
    const cleanEmail = email.trim();
    if (!isValidEmailFormat(cleanEmail)) {
      setAuthError('Please enter a valid email address (for example, name@gmail.com).');
      return false;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters long.');
      return false;
    }

    setAuthError(null);
    setSigningIn(true);
    try {
      const res = await apiRequest<AuthResponse>('/api/auth/signup', {
        method: 'POST',
        body: {
          email: cleanEmail,
          password,
          accountType: options?.accountType || 'customer',
          displayName: options?.displayName,
          phone: options?.phone,
          area: options?.area,
          category: options?.category,
          specialty: options?.specialty,
          hourlyRateInr: options?.hourlyRateInr,
          upiId: options?.upiId,
        },
      });
      setStoredToken(res.token);
      setUser(res.user);
      setProfile(res.profile);
      setPrivateInfo(res.privateInfo);
      setAuthError(null);
      await loadWorkspace(true);
      return true;
    } catch (err) {
      setAuthError(formatAuthError(err));
      return false;
    } finally {
      setSigningIn(false);
    }
  };

  const sendPasswordReset = async (
    email: string,
  ): Promise<{ ok: boolean; message: string }> => {
    const cleanEmail = email.trim();
    if (!isValidEmailFormat(cleanEmail)) {
      return {
        ok: false,
        message: 'Please enter a valid email address.',
      };
    }
    return {
      ok: true,
      message: `For security, ask a KaamProof admin to reset the password for ${cleanEmail} from the Admin portal, or create a new account if you haven't signed up yet.`,
    };
  };

  const retryProfileSync = async (): Promise<boolean> => {
    setAuthError(null);
    setSigningIn(true);
    try {
      return await loadWorkspace(true);
    } finally {
      setSigningIn(false);
    }
  };

  const switchCustomerWorkerRole = async (targetType: AccountSignupType): Promise<void> => {
    if (!user || !profile) return;
    if (profile.role !== 'customer' && profile.role !== 'worker') return;
    await apiRequest('/api/profile/role', {
      method: 'POST',
      body: { targetType },
    });
    notifyWorkspaceChanged();
  };

  const clearAuthError = () => setAuthError(null);

  const logout = async () => {
    try {
      await apiRequest('/api/auth/signout', { method: 'POST' });
    } catch {
      // Clear client state even if network request fails
    }
    setStoredToken(null);
    setUser(null);
    setProfile(null);
    setPrivateInfo(null);
    setTasks([]);
    setUsers([]);
    setWorkerLocations([]);
    setGpsLogs([]);
    setPayouts([]);
    setNotifications([]);
    setAutomationRules([]);
    setPreviewAsWorker(false);
    setAuthError(null);
    await loadPublicShowcase();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        privateInfo,
        showcasePros,
        myShowcasePro,
        reviews,
        authReady,
        signingIn,
        effectiveRole,
        isRealAdmin,
        previewAsWorker,
        setPreviewAsWorker,
        signInWithEmail,
        signUpWithEmail,
        sendPasswordReset,
        retryProfileSync,
        switchCustomerWorkerRole,
        clearAuthError,
        logout,
        tasks,
        users: resolvedUsers,
        workerLocations,
        gpsLogs,
        payouts,
        notifications,
        automationRules,
        dataLoading,
        authError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
