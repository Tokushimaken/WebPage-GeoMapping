import { useState } from 'react';
import { Check, Minus, RotateCcw, Shield, Trash2, UserPlus } from 'lucide-react';
import { authService } from '../../services/authService';
import {
  getRolePermissions,
  ROLE_META,
  type UserAccount,
  type UserRole,
} from '../../types/auth';

interface AccountsPanelProps {
  currentUser: UserAccount;
  accounts: UserAccount[];
  onNotify: (msg: string) => void;
}

const PERMISSION_ROWS: Array<{ label: string; key: keyof ReturnType<typeof getRolePermissions> }> = [
  { label: 'Explore Map, Filters & Timeline', key: 'canViewExplore' },
  { label: 'View Exhibition Stories (Sidecar & Tour)', key: 'canViewStories' },
  { label: 'View & Add Research Annotations', key: 'canAddAnnotations' },
  { label: 'Access Research Workspace', key: 'canAccessWorkspace' },
  { label: 'Create & Edit Objects / Geo-Points', key: 'canEditObjectsAndLocations' },
  { label: 'Import CSV / Excel (Merge)', key: 'canImportMerge' },
  { label: 'Run Batch Geocoding Assistant', key: 'canRunGeocoding' },
  { label: 'Delete Objects, Locations & Any Note', key: 'canDeleteObjectsAndLocations' },
  { label: 'Replace Entire Dataset on Import', key: 'canImportReplace' },
  { label: 'Edit Exhibition Stories (Story Builder)', key: 'canEditStories' },
  { label: 'Configure GA4, Publish JSON & Reset Data', key: 'canManageAnalyticsAndPublish' },
  { label: 'Manage User Accounts & Roles', key: 'canManageAccounts' },
];

export function AccountsPanel({ currentUser, accounts, onNotify }: AccountsPanelProps) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [institution, setInstitution] = useState('');
  const [role, setRole] = useState<UserRole>('contributor');
  const [error, setError] = useState<string | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = authService.createAccount({ name, email, institution, role });
    if (res.error) {
      setError(res.error);
      return;
    }
    setName('');
    setEmail('');
    setInstitution('');
    setRole('contributor');
    onNotify(`Created ${ROLE_META[role].shortLabel} account for ${res.account?.name}`);
  };

  const handleRoleChange = (userId: string, nextRole: UserRole) => {
    setError(null);
    const res = authService.updateAccountRole(userId, nextRole);
    if (!res.ok) {
      setError(res.error ?? 'Could not update role.');
      return;
    }
    onNotify(`Updated role to ${ROLE_META[nextRole].shortLabel}`);
  };

  const handleDelete = (userId: string) => {
    setError(null);
    const res = authService.deleteAccount(userId);
    if (!res.ok) {
      setError(res.error ?? 'Could not delete account.');
      return;
    }
    onNotify('Account deleted');
  };

  const viewerPerms = getRolePermissions('viewer');
  const contributorPerms = getRolePermissions('contributor');
  const adminPerms = getRolePermissions('admin');

  return (
    <div className="workspace-container">
      <div className="panel-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <h2 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={19} style={{ color: 'var(--accent-primary)' }} />
              <span>User Accounts &amp; Role Management</span>
            </h2>
            <p className="panel-subtitle">
              Manage local researcher accounts and assign <strong>Viewer</strong>,{' '}
              <strong>Contributor</strong>, or <strong>Admin</strong> permissions across the platform.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              authService.resetAccounts();
              onNotify('Reset demo accounts to defaults');
            }}
          >
            <RotateCcw size={13} />
            <span>Reset Default Accounts</span>
          </button>
        </div>

        {error && (
          <div className="notice-box notice-error" style={{ marginBottom: 14 }}>
            <div>{error}</div>
          </div>
        )}

        <form onSubmit={handleCreate}>
          <div className="form-grid-2">
            <div>
              <label className="field-label">Full Name</label>
              <input
                className="input"
                required
                placeholder="e.g. Dr. Hannah Novak"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Email Address</label>
              <input
                className="input"
                type="email"
                required
                placeholder="hannah.novak@museum.at"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>
          <div className="form-grid-2" style={{ marginTop: 12 }}>
            <div>
              <label className="field-label">Institution</label>
              <input
                className="input"
                placeholder="e.g. Weltmuseum Wien"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label">Assigned Role</label>
              <select
                className="select"
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
              >
                <option value="viewer">Viewer (Public Read-Only)</option>
                <option value="contributor">Contributor (Edit &amp; Add Data)</option>
                <option value="admin">Admin (Full Curatorial Control)</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
            <button type="submit" className="btn btn-primary btn-sm">
              <UserPlus size={14} />
              <span>Add User Account</span>
            </button>
          </div>
        </form>
      </div>

      {/* Existing Accounts Table */}
      <div className="panel-card">
        <h3>Registered Accounts ({accounts.length})</h3>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Institution</th>
                <th>Role</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => {
                const isSelf = acc.id === currentUser.id;
                return (
                  <tr key={acc.id}>
                    <td>
                      <strong>{acc.name}</strong>
                      {isSelf && (
                        <span
                          className="pill"
                          style={{
                            marginLeft: 6,
                            background: 'var(--accent-primary-soft)',
                            color: 'var(--accent-primary)',
                          }}
                        >
                          You
                        </span>
                      )}
                      <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{acc.email}</div>
                    </td>
                    <td>{acc.institution ?? '—'}</td>
                    <td>
                      <select
                        className="select"
                        style={{ width: 'auto', minWidth: 140, padding: '5px 8px', fontSize: 12 }}
                        value={acc.role}
                        aria-label={`Role for ${acc.name}`}
                        onChange={(e) => handleRoleChange(acc.id, e.target.value as UserRole)}
                      >
                        <option value="viewer">Viewer</option>
                        <option value="contributor">Contributor</option>
                        <option value="admin">Admin</option>
                      </select>
                    </td>
                    <td className="font-mono" style={{ fontSize: 11.5 }}>
                      {acc.created_at}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-ghost"
                        disabled={isSelf}
                        title={isSelf ? 'Cannot delete active session user' : `Delete ${acc.name}`}
                        onClick={() => handleDelete(acc.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Permissions Reference Matrix */}
      <div className="panel-card">
        <h3>Role Permissions Matrix</h3>
        <p className="panel-subtitle">
          Overview of capabilities enforced across Explore Map, Exhibition Stories, and Research Workspace.
        </p>
        <div className="data-table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th style={{ textAlign: 'center' }}>Viewer</th>
                <th style={{ textAlign: 'center' }}>Contributor</th>
                <th style={{ textAlign: 'center' }}>Admin</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSION_ROWS.map((row) => (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  {[viewerPerms[row.key], contributorPerms[row.key], adminPerms[row.key]].map(
                    (allowed, idx) => (
                      <td key={idx} style={{ textAlign: 'center' }}>
                        {allowed ? (
                          <Check size={15} style={{ color: 'var(--accent-moss)' }} />
                        ) : (
                          <Minus size={14} style={{ color: 'var(--border-strong)' }} />
                        )}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
