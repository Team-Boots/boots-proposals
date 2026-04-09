'use client';

import { useEffect, useState } from 'react';
import { Save, Loader2, MessageSquare, Sparkles } from 'lucide-react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { createBrowserClient } from '@/lib/supabase';

interface ProfileData {
  full_name: string;
  email: string;
}

interface OrgData {
  name: string;
  slug: string;
  plan: string;
  chatbot_instructions: string;
}

export default function GeneralSettingsPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfileData>({ full_name: '', email: '' });
  const [org, setOrg] = useState<OrgData>({ name: '', slug: '', plan: '', chatbot_instructions: '' });
  const [loading, setLoading] = useState(true);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingOrg, setSavingOrg] = useState(false);
  const [savingChatbot, setSavingChatbot] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ current: '', new_password: '', confirm: '' });

  useEffect(() => {
    fetchSettings();
  }, []);

  async function fetchSettings() {
    try {
      const supabase = createBrowserClient();

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profileRow } = await supabase
        .from('profiles')
        .select('active_org_id, full_name')
        .eq('id', user.id)
        .single();

      setProfile({
        full_name: user.user_metadata?.full_name || profileRow?.full_name || '',
        email: user.email || '',
      });

      if (profileRow?.active_org_id) {
        const { data: orgRow } = await supabase
          .from('organizations')
          .select('name, slug, plan, chatbot_instructions')
          .eq('id', profileRow.active_org_id)
          .single() as { data: { name: string; slug: string; plan: string; chatbot_instructions: string } | null };
        if (orgRow) setOrg({ ...orgRow, chatbot_instructions: orgRow.chatbot_instructions || '' });
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!profile.full_name.trim()) {
      toast.error('Name cannot be empty');
      return;
    }
    setSavingProfile(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ full_name: profile.full_name.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Update failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(body.error || 'Update failed');
        return;
      }
      toast.success('Profile updated');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleSaveOrg(e: React.FormEvent) {
    e.preventDefault();
    if (!org.name.trim()) {
      toast.error('Organization name cannot be empty');
      return;
    }
    setSavingOrg(true);
    try {
      const res = await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: org.name.trim() }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Update failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(body.error || 'Update failed');
        return;
      }
      toast.success('Organization updated');
    } finally {
      setSavingOrg(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    if (passwordForm.new_password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (passwordForm.new_password !== passwordForm.confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetch('/api/profile/password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordForm.new_password }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Password change failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(body.error || 'Password change failed');
        return;
      }
      toast.success('Password updated');
      setPasswordForm({ current: '', new_password: '', confirm: '' });
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleSaveChatbot(e: React.FormEvent) {
    e.preventDefault();
    setSavingChatbot(true);
    try {
      const res = await fetch('/api/org', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatbot_instructions: org.chatbot_instructions }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ error: 'Update failed' }));
        if (res.status === 401) { toast.error('Session expired. Please refresh and log in again.'); return; }
        toast.error(body.error || 'Update failed');
        return;
      }
      toast.success('Chatbot instructions updated');
    } finally {
      setSavingChatbot(false);
    }
  }

  const inputClass = 'w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-gray-900 text-sm placeholder:text-gray-400 focus:outline-none focus:border-[var(--gold)] focus:ring-1 focus:ring-[var(--gold)]/30 transition-colors';
  const labelClass = 'block text-sm font-medium text-gray-900 mb-1.5';
  const sectionClass = 'bg-white border border-gray-100 shadow-sm rounded-xl p-6';

  if (loading) {
    return <div className="text-gray-500 text-center py-20">Loading...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Profile Section */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-5">Profile</h2>
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className={labelClass}>Full Name</label>
            <input
              type="text"
              value={profile.full_name}
              onChange={(e) => setProfile(p => ({ ...p, full_name: e.target.value }))}
              className={inputClass}
              placeholder="Your name"
            />
          </div>
          <div>
            <label className={labelClass}>Email</label>
            <input
              type="email"
              value={profile.email}
              disabled
              className={`${inputClass} opacity-50 cursor-not-allowed`}
            />
            <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
            >
              {savingProfile ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Profile
            </button>
          </div>
        </form>
      </section>

      {/* Organization Section */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-5">Organization</h2>
        <form onSubmit={handleSaveOrg} className="space-y-4">
          <div>
            <label className={labelClass}>Organization Name</label>
            <input
              type="text"
              value={org.name}
              onChange={(e) => setOrg(o => ({ ...o, name: e.target.value }))}
              className={inputClass}
              placeholder="Your organization"
            />
          </div>
          <div className="flex gap-4">
            <div className="flex-1">
              <label className={labelClass}>Slug</label>
              <input
                type="text"
                value={org.slug}
                disabled
                className={`${inputClass} opacity-50 cursor-not-allowed`}
              />
            </div>
            <div className="flex-1">
              <label className={labelClass}>Plan</label>
              <input
                type="text"
                value={org.plan ? org.plan.charAt(0).toUpperCase() + org.plan.slice(1) : 'Free'}
                disabled
                className={`${inputClass} opacity-50 cursor-not-allowed`}
              />
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingOrg}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
            >
              {savingOrg ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Organization
            </button>
          </div>
        </form>
      </section>

      {/* Chatbot Instructions Section */}
      <section id="chatbot" className={sectionClass}>
        <div className="flex items-center gap-2 mb-5">
          <MessageSquare size={18} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-lg">Chatbot Instructions</h2>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Provide custom instructions for your AI chatbot. These will be included in every conversation to tailor responses to your business.
        </p>
        <form onSubmit={handleSaveChatbot} className="space-y-4">
          <div>
            <textarea
              value={org.chatbot_instructions}
              onChange={(e) => setOrg(o => ({ ...o, chatbot_instructions: e.target.value }))}
              className={`${inputClass} min-h-[120px] resize-y`}
              placeholder="e.g., Always greet clients by name. Focus on residential construction projects. Use a professional but friendly tone."
              rows={5}
            />
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={savingChatbot}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
            >
              {savingChatbot ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Instructions
            </button>
          </div>
        </form>
      </section>

      {/* Replay Welcome Tour Section */}
      <section className={sectionClass}>
        <div className="flex items-center gap-2 mb-3">
          <Sparkles size={18} className="text-[var(--gold)]" />
          <h2 className="text-gray-900 font-bold text-lg">Welcome Tour</h2>
        </div>
        <p className="text-sm text-gray-500 mb-4">
          Replay the brain reveal and portal tour. Shows what Boots knows about your business
          and where each setting lives.
        </p>
        <button
          type="button"
          onClick={() => router.push('/welcome')}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors"
        >
          <Sparkles size={14} />
          Replay welcome tour
        </button>
      </section>

      {/* Change Password Section */}
      <section className={sectionClass}>
        <h2 className="text-gray-900 font-bold text-lg mb-5">Change Password</h2>
        <form onSubmit={handleChangePassword} className="space-y-4 max-w-sm">
          <div>
            <label className={labelClass}>New Password</label>
            <input
              type="password"
              value={passwordForm.new_password}
              onChange={(e) => setPasswordForm(p => ({ ...p, new_password: e.target.value }))}
              className={inputClass}
              placeholder="Minimum 8 characters"
            />
          </div>
          <div>
            <label className={labelClass}>Confirm Password</label>
            <input
              type="password"
              value={passwordForm.confirm}
              onChange={(e) => setPasswordForm(p => ({ ...p, confirm: e.target.value }))}
              className={inputClass}
              placeholder="Confirm new password"
            />
          </div>
          <div className="pt-2">
            <button
              type="submit"
              disabled={changingPassword || !passwordForm.new_password}
              className="flex items-center gap-2 px-4 py-2 bg-[var(--gold)] text-[var(--navy)] font-bold text-sm rounded-lg hover:bg-[var(--gold-dark)] transition-colors disabled:opacity-50"
            >
              {changingPassword ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Update Password
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
