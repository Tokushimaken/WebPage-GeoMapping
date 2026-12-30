import type { UserAccount, UserRole } from '../types/auth';

const ACCOUNTS_STORAGE_KEY = 'dob_auth_accounts_v1';
const SESSION_STORAGE_KEY = 'dob_auth_session_user_id_v1';

export const DEFAULT_ACCOUNTS: UserAccount[] = [
  {
    id: 'usr-viewer',
    name: 'Guest Visitor',
    email: 'visitor@dob-exhibition.org',
    role: 'viewer',
    institution: 'Public Exhibition',
    created_at: '2026-12-30',
  },
  {
    id: 'usr-contributor',
    name: 'Anna Berger',
    email: 'anna.berger@univie.ac.at',
    role: 'contributor',
    institution: 'Digital Humanities Research Team',
    created_at: '2026-12-30',
  },
  {
    id: 'usr-admin',
    name: 'Dr. Clara Lindner',
    email: 'admin@dob-exhibition.org',
    role: 'admin',
    institution: 'Project Lead / Curator',
    created_at: '2026-12-30',
  },
];

/**
 * AuthService abstracts user accounts and session management in local browser storage
 * for Phase 2a (zero-backend GitHub Pages). Ready to be swapped for Supabase Auth in Phase 2b.
 */
class LocalAuthService {
  private accounts: UserAccount[];
  private currentUserId: string;
  private listeners = new Set<() => void>();

  constructor() {
    this.accounts = this.loadAccounts();
    this.currentUserId = this.loadSessionUserId();
  }

  private loadAccounts(): UserAccount[] {
    try {
      const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as UserAccount[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Fallback to defaults
    }
    return structuredClone(DEFAULT_ACCOUNTS);
  }

  private loadSessionUserId(): string {
    try {
      const saved = localStorage.getItem(SESSION_STORAGE_KEY);
      if (saved && this.accounts.some((a) => a.id === saved)) {
        return saved;
      }
    } catch {
      // Fallback to default public viewer
    }
    return 'usr-viewer';
  }

  private persist() {
    try {
      localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(this.accounts));
      localStorage.setItem(SESSION_STORAGE_KEY, this.currentUserId);
    } catch (err) {
      console.warn('Could not persist auth state:', err);
    }
    this.listeners.forEach((fn) => fn());
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  getAccounts(): UserAccount[] {
    return this.accounts;
  }

  getCurrentUser(): UserAccount {
    return (
      this.accounts.find((a) => a.id === this.currentUserId) ??
      this.accounts[0] ??
      DEFAULT_ACCOUNTS[0]
    );
  }

  signInById(userId: string): UserAccount | null {
    const found = this.accounts.find((a) => a.id === userId);
    if (!found) return null;
    this.currentUserId = found.id;
    this.persist();
    return found;
  }

  signInByEmail(email: string, passcode?: string): { user?: UserAccount; error?: string } {
    const cleanEmail = email.trim().toLowerCase();
    const found = this.accounts.find((a) => a.email.toLowerCase() === cleanEmail);
    if (!found) {
      return { error: 'No account found with this email address.' };
    }
    if (found.passcode && found.passcode !== (passcode ?? '')) {
      return { error: 'Incorrect passcode for this account.' };
    }
    this.currentUserId = found.id;
    this.persist();
    return { user: found };
  }

  signOutToViewer() {
    const viewer = this.accounts.find((a) => a.role === 'viewer') ?? DEFAULT_ACCOUNTS[0];
    this.currentUserId = viewer.id;
    this.persist();
  }

  createAccount(input: {
    name: string;
    email: string;
    role: UserRole;
    institution?: string;
    passcode?: string;
  }): { account?: UserAccount; error?: string } {
    const cleanEmail = input.email.trim().toLowerCase();
    const cleanName = input.name.trim();
    if (!cleanName || !cleanEmail) {
      return { error: 'Name and email address are required.' };
    }
    if (this.accounts.some((a) => a.email.toLowerCase() === cleanEmail)) {
      return { error: 'An account with this email address already exists.' };
    }

    const account: UserAccount = {
      id: `usr-${Date.now().toString(36)}`,
      name: cleanName,
      email: cleanEmail,
      role: input.role,
      institution: input.institution?.trim() || undefined,
      passcode: input.passcode?.trim() || undefined,
      created_at: new Date().toISOString().slice(0, 10),
    };
    this.accounts = [...this.accounts, account];
    this.persist();
    return { account };
  }

  updateAccountRole(userId: string, role: UserRole): { ok: boolean; error?: string } {
    const target = this.accounts.find((a) => a.id === userId);
    if (!target) return { ok: false, error: 'Account not found.' };

    // Prevent locking out the last remaining Admin
    const adminCount = this.accounts.filter((a) => a.role === 'admin').length;
    if (target.role === 'admin' && role !== 'admin' && adminCount <= 1) {
      return { ok: false, error: 'At least one Admin account must remain active.' };
    }

    this.accounts = this.accounts.map((a) => (a.id === userId ? { ...a, role } : a));
    this.persist();
    return { ok: true };
  }

  deleteAccount(userId: string): { ok: boolean; error?: string } {
    const target = this.accounts.find((a) => a.id === userId);
    if (!target) return { ok: false, error: 'Account not found.' };
    if (target.id === this.currentUserId) {
      return { ok: false, error: 'You cannot delete the currently signed-in account.' };
    }
    const adminCount = this.accounts.filter((a) => a.role === 'admin').length;
    if (target.role === 'admin' && adminCount <= 1) {
      return { ok: false, error: 'Cannot delete the last remaining Admin account.' };
    }
    this.accounts = this.accounts.filter((a) => a.id !== userId);
    this.persist();
    return { ok: true };
  }

  resetAccounts() {
    this.accounts = structuredClone(DEFAULT_ACCOUNTS);
    this.currentUserId = 'usr-viewer';
    this.persist();
  }
}

export const authService = new LocalAuthService();
