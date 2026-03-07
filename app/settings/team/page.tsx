'use client';

import { useEffect, useState } from 'react';
import { UserPlus, Loader2, Trash2, Mail } from 'lucide-react';
import toast from 'react-hot-toast';
import { ROLE_DISPLAY_NAMES, ROLE_OPTIONS } from '@/lib/roles';
import { createBrowserClient } from '@/lib/supabase';
import ConfirmDialog from '@/components/ConfirmDialog';

interface TeamMember {
  id: string;
  profile_id: string;
  full_name: string;
  email: string;
  role: string;
  accepted_at: string | null;
}

export default function TeamSettingsPage() {
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [inviting, setInviting] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string>('');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  useEffect(() => {
    fetchCurrentUser();
    fetchMembers();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchCurrentUser() {
    const supabase = createBrowserClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setCurrentUserId(user.id);
  }

  async function fetchMembers() {
    try {
      const res = await fetch('/api/team');
      if (!res.ok) {
        if (res.status === 403) {
          toast.error('You do not have permission to view team members');
          return;
        }
        const body = await res.json().catch(() => ({ error: 'Failed to load team' }));
        toast.error(body.error || 'Failed to load team');
        return;
      }
      const data = await res.json();
      setMembers(data);
      // Find current user's role
      const me = data.find((m: TeamMember) => m.profile_id === currentUserId);
      if (me) setCurrentRole(me.role);
    } finally {
      setLoading(false);
    }
  }

  // Re-derive current role when members or currentUserId change
  useEffect(() => {
    if (currentUserId && members.length > 0) {
      const me = members.find((m) => m.profile_id === currentUserId);
      if (me) setCurrentRole(me.role);
    }
  }, [currentUserId, members]);

  function openConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) {
      toast.error('Email is required');
      return;
    }
    setConfirmOpen(true);
  }

  async function handleInviteConfirmed() {
    setInviting(true);
    try {
      const res = await fetch('/api/team', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: inviteEmail.trim(), role: inviteRole }),
      });
      const body = await res.json().catch(() => ({ error: 'Invite failed' }));
      if (!res.ok) {
        toast.error(body.error || 'Invite failed');
        return;
      }
      if (body.invited) {
        toast.success(`Invitation sent to ${inviteEmail.trim()}`);
      } else {
        toast.success('Member added successfully');
      }
      setInviteEmail('');
      setInviteRole('member');
      setConfirmOpen(false);
      fetchMembers();
    } finally {
      setInviting(false);
    }
  }

  async function handleChangeRole(memberId: string, newRole: string) {
    const res = await fetch(`/api/team/${memberId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: newRole }),
    });
    const body = await res.json().catch(() => ({ error: 'Update failed' }));
    if (!res.ok) {
      toast.error(body.error || 'Failed to change role');
      return;
    }
    toast.success('Role updated');
    fetchMembers();
  }

  async function handleRemove(memberId: string) {
    if (!confirm('Are you sure you want to remove this member?')) return;
    setRemovingId(memberId);
    try {
      const res = await fetch(`/api/team/${memberId}`, { method: 'DELETE' });
      const body = await res.json().catch(() => ({ error: 'Remove failed' }));
      if (!res.ok) {
        toast.error(body.error || 'Failed to remove member');
        return;
      }
      toast.success('Member removed');
      fetchMembers();
    } finally {
      setRemovingId(null);
    }
  }

  const isOwner = currentRole === 'owner';

  const inputClass = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-colors';
  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  const roleName = ROLE_OPTIONS.find((o) => o.value === inviteRole)?.label ?? inviteRole;

  return (
    <div className="space-y-8">
      {/* Confirmation dialog */}
      <ConfirmDialog
        open={confirmOpen}
        title="Send team invitation"
        confirmLabel="Send invitation"
        onConfirm={handleInviteConfirmed}
        onCancel={() => setConfirmOpen(false)}
        loading={inviting}
      >
        <p>
          An invitation email with a magic link will be sent to{' '}
          <strong className="text-gray-900">{inviteEmail}</strong> with the role{' '}
          <strong className="text-gray-900">{roleName}</strong>.
        </p>
        <p className="mt-2 text-gray-500">
          If they don&apos;t have an account yet, one will be created automatically when they accept.
        </p>
      </ConfirmDialog>

      {/* Invite Member Section */}
      <section className={sectionClass}>
        <div className="flex items-center gap-2 mb-5">
          <UserPlus size={18} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-lg">Invite Member</h2>
        </div>
        <form onSubmit={openConfirm} className="flex gap-3 items-end">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-900 mb-1.5">Email</label>
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              className={inputClass}
              placeholder="team@example.com"
            />
          </div>
          <div className="w-48">
            <label className="block text-sm font-medium text-gray-900 mb-1.5">Role</label>
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className={inputClass}
            >
              {ROLE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={inviting}
            className="flex items-center gap-2 px-4 py-2.5 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50 whitespace-nowrap"
          >
            {inviting ? <Loader2 size={14} className="animate-spin" /> : <Mail size={14} />}
            Send Invite
          </button>
        </form>
        <p className="mt-3 text-xs text-gray-400">
          An invitation email will be sent. If the recipient doesn&apos;t have an account, one will be created when they accept.
        </p>
      </section>

      {/* Team Members Section */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-5">Team Members</h2>
        <div className="divide-y divide-gray-100">
          {members.map((member) => {
            const isSelf = member.profile_id === currentUserId;
            return (
              <div key={member.id} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900 truncate">
                      {member.full_name || 'Unnamed'}
                    </span>
                    {isSelf && (
                      <span className="text-xs bg-gray-100 text-gray-500 px-1.5 py-0.5 rounded">You</span>
                    )}
                    {!member.accepted_at && (
                      <span className="text-xs bg-amber-50 text-amber-600 border border-amber-200 px-1.5 py-0.5 rounded">Pending</span>
                    )}
                  </div>
                  <p className="text-xs text-gray-500 truncate">{member.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  {isOwner && !isSelf && member.role !== 'owner' ? (
                    <select
                      value={member.role}
                      onChange={(e) => handleChangeRole(member.id, e.target.value)}
                      className="px-2 py-1 text-xs border border-gray-200 rounded-lg bg-gray-50 text-gray-700 focus:outline-none focus:border-[var(--gold)]"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-gray-500 bg-gray-50 px-2 py-1 rounded-lg">
                      {ROLE_DISPLAY_NAMES[member.role] || member.role}
                    </span>
                  )}
                  {isOwner && !isSelf && member.role !== 'owner' && (
                    <button
                      onClick={() => handleRemove(member.id)}
                      disabled={removingId === member.id}
                      className="text-red-400 hover:text-red-600 transition-colors disabled:opacity-50"
                      title="Remove member"
                    >
                      {removingId === member.id ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Trash2 size={14} />
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
          {members.length === 0 && (
            <p className="text-sm text-gray-400 py-4 text-center">No team members found</p>
          )}
        </div>
      </section>
    </div>
  );
}
