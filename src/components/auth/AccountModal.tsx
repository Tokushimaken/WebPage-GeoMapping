import { useState } from 'react';
import {
  Check,
  Info,
  LogIn,
  LogOut,
  Shield,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { authService } from '../../services/authService';
import { ROLE_META, type UserAccount, type UserRole } from '../../types/auth';

interface AccountModalProps {
  open: boolean;
  currentUser: UserAccount;
  accounts: UserAccount[];
  promptMessage?: string | null;
  onClose: () => void;
  onSignedIn: (user: UserAccount) => void;
}

export function AccountModal({
  open,
  currentUser,
  accounts,
  promptMessage,
  onClose,
  onSignedIn,
}: AccountModalProps) {
  const [tab, setTab] = useState<'switch' | 'signin' | 'register'>('switch');
  const [email, setEmail] = useState('');
  const [passcode, setPasscode] = useState('');
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regInstitution, setRegInstitution] = useState('');
  const [regRole, setRegRole] = useState<UserRole>('contributor');
  const [regPasscode, setRegPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleQuickSwitch = (userId: string) => {
    setError(null);
    const user = authService.signInById(userId);
    if (user) {
      onSignedIn(user);
      onClose();
    }
  };

  const handleEmailSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = authService.signInByEmail(email, passcode);
    if (res.error || !res.user) {
      setError(res.error ?? 'Sign-in failed.');
      return;
    }
    onSignedIn(res.user);
    onClose();
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = authService.createAccount({
      name: regName,
      email: regEmail,
      institution: regInstitution,
      role: regRole,
      passcode: regPasscode,
    });
    if (res.error || !res.account) {
      setError(res.error ?? 'Could not create account.');
      return;
    }
    authService.signInById(res.account.id);
    onSignedIn(res.account);
    setRegName('');
    setRegEmail('');
    setRegInstitution('');
    setRegPasscode('');
    onClose();
  };

  const currentRoleMeta = ROLE_META[currentUser.role];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="User Account and Role Management"
      onClick={onClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <h2 style={{ margin: 0, fontSize: 20 }}>Account &amp; Role Access</h2>
            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              Signed in as <strong>{currentUser.name}</strong>{' '}
              <span
                className="pill"
                style={{
                  background: currentRoleMeta.badgeBg,
                  color: currentRoleMeta.color,
                  marginLeft: 4,
                }}
              >
                {currentRoleMeta.shortLabel}
              </span>
            </div>
          </div>
          <button
            id="close-account-modal-btn"
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={onClose}
            aria-label="Close account modal"
          >
            <X size={16} />
          </button>
        </div>

        <div className="modal-body">
          {promptMessage && (
            <div className="notice-box notice-warn" style={{ marginBottom: 14 }}>
              <Shield size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>{promptMessage}</div>
            </div>
          )}

          <div className="mode-nav" style={{ width: '100%', marginBottom: 16 }}>
            <button
              id="auth-tab-switch"
              type="button"
              className={`mode-nav-btn${tab === 'switch' ? ' active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setError(null);
                setTab('switch');
              }}
            >
              <UserCheck size={14} />
              <span>Quick Role Switch</span>
            </button>
            <button
              id="auth-tab-signin"
              type="button"
              className={`mode-nav-btn${tab === 'signin' ? ' active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setError(null);
                setTab('signin');
              }}
            >
              <LogIn size={14} />
              <span>Email Sign In</span>
            </button>
            <button
              id="auth-tab-register"
              type="button"
              className={`mode-nav-btn${tab === 'register' ? ' active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => {
                setError(null);
                setTab('register');
              }}
            >
              <UserPlus size={14} />
              <span>New Account</span>
            </button>
          </div>

          {error && (
            <div className="notice-box notice-error" style={{ marginBottom: 12 }}>
              <div>{error}</div>
            </div>
          )}

          {tab === 'switch' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {accounts.map((acc) => {
                const meta = ROLE_META[acc.role];
                const isActive = acc.id === currentUser.id;
                return (
                  <button
                    key={acc.id}
                    id={`switch-account-${acc.role}-${acc.id}`}
                    type="button"
                    className={`account-role-card${isActive ? ' active' : ''}`}
                    onClick={() => handleQuickSwitch(acc.id)}
                  >
                    <div className="account-role-card-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: 14, color: 'var(--ink-primary)' }}>
                          {acc.name}
                        </strong>
                        <span
                          className="pill"
                          style={{ background: meta.badgeBg, color: meta.color }}
                        >
                          {meta.label}
                        </span>
                      </div>
                      {isActive && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 11.5,
                            fontWeight: 600,
                            color: 'var(--accent-primary)',
                          }}
                        >
                          <Check size={13} /> Active
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)', marginTop: 2 }}>
                      {acc.email}
                      {acc.institution ? ` · ${acc.institution}` : ''}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 5 }}>
                      {meta.description}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleEmailSignIn} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label htmlFor="signin-email-input" className="field-label">
                  Email Address
                </label>
                <input
                  id="signin-email-input"
                  type="email"
                  required
                  className="input"
                  placeholder="admin@dob-exhibition.org"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="signin-passcode-input" className="field-label">
                  Passcode (optional for default demo accounts)
                </label>
                <input
                  id="signin-passcode-input"
                  type="password"
                  className="input"
                  placeholder="Leave blank if none set"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>
                <LogIn size={14} />
                <span>Sign In</span>
              </button>
            </form>
          )}

          {tab === 'register' && (
            <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div className="form-grid-2">
                <div>
                  <label htmlFor="reg-name-input" className="field-label">
                    Full Name
                  </label>
                  <input
                    id="reg-name-input"
                    required
                    className="input"
                    placeholder="e.g. Dr. Lukas Weber"
                    value={regName}
                    onChange={(e) => setRegName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="reg-email-input" className="field-label">
                    Email Address
                  </label>
                  <input
                    id="reg-email-input"
                    type="email"
                    required
                    className="input"
                    placeholder="lukas.weber@uni.at"
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                  />
                </div>
              </div>
              <div className="form-grid-2">
                <div>
                  <label htmlFor="reg-institution-input" className="field-label">
                    Institution / Department
                  </label>
                  <input
                    id="reg-institution-input"
                    className="input"
                    placeholder="e.g. University of Vienna"
                    value={regInstitution}
                    onChange={(e) => setRegInstitution(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="reg-role-select" className="field-label">
                    Role
                  </label>
                  <select
                    id="reg-role-select"
                    className="select"
                    value={regRole}
                    onChange={(e) => setRegRole(e.target.value as UserRole)}
                  >
                    <option value="viewer">Viewer (Public Read-Only)</option>
                    <option value="contributor">Contributor (Research &amp; Edit)</option>
                    <option value="admin">Admin (Curator / Full Access)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="reg-passcode-input" className="field-label">
                  Optional Local Passcode
                </label>
                <input
                  id="reg-passcode-input"
                  type="password"
                  className="input"
                  placeholder="Optional"
                  value={regPasscode}
                  onChange={(e) => setRegPasscode(e.target.value)}
                />
              </div>
              <button type="submit" className="btn btn-primary" style={{ alignSelf: 'flex-end' }}>
                <UserPlus size={14} />
                <span>Create Account &amp; Sign In</span>
              </button>
            </form>
          )}

          <div className="notice-box notice-info" style={{ marginTop: 16 }}>
            <Info size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 12 }}>
              <strong>Phase 2a Local Session:</strong> Accounts and role permissions run locally in
              your browser for zero-backend GitHub Pages hosting. Connect Supabase Auth later in{' '}
              <code>authService.ts</code> for server-enforced authentication.
            </div>
          </div>
        </div>

        {currentUser.role !== 'viewer' && (
          <div className="modal-footer">
            <button
              id="sign-out-to-viewer-btn"
              type="button"
              className="btn btn-sm"
              onClick={() => {
                authService.signOutToViewer();
                onSignedIn(authService.getCurrentUser());
                onClose();
              }}
            >
              <LogOut size={13} />
              <span>Sign Out (Switch to Public Viewer)</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
