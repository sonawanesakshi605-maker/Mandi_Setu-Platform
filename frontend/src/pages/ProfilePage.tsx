import React, { useState } from 'react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { LangCode } from '../i18n/translations';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { setLang } = useLanguage();
  const [name, setName] = useState(user?.name || '');
  const [state, setState] = useState(user?.state || '');
  const [district, setDistrict] = useState(user?.district || '');
  const [village, setVillage] = useState(user?.village_or_city || '');
  const [language, setLanguage] = useState<LangCode>(user?.language || 'en');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-[#657367]">Please sign in to manage your profile.</p>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await apiRequest('/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, state, district, village_or_city: village, language })
      });
      setLang(language);
      await refreshUser();
      setMessage('Profile updated successfully.');
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="ms-card p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 border-b border-[#E3E9DC] pb-4">
          <div>
            <h1 className="font-heading text-2xl font-bold text-[#123D2B]">User Profile</h1>
            <p className="text-sm text-[#657367]">{user.email} • {user.phone}</p>
          </div>
          <span className="rounded-full bg-[#123D2B] px-3 py-1 text-xs font-bold uppercase text-[#F4B942]">
            {user.role}
          </span>
        </div>

        {message && (
          <div role="status" className="mt-4 rounded-xl bg-[#B9DBA5]/30 p-3 text-sm font-medium text-[#123D2B]">
            {message}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label htmlFor="prof-name" className="mb-1 block text-sm font-semibold">Full Name</label>
            <input id="prof-name" value={name} onChange={(e) => setName(e.target.value)} className="ms-input" required />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-state" className="mb-1 block text-sm font-semibold">State</label>
              <input id="prof-state" value={state} onChange={(e) => setState(e.target.value)} className="ms-input" />
            </div>
            <div>
              <label htmlFor="prof-district" className="mb-1 block text-sm font-semibold">District</label>
              <input id="prof-district" value={district} onChange={(e) => setDistrict(e.target.value)} className="ms-input" />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="prof-village" className="mb-1 block text-sm font-semibold">Village / City</label>
              <input id="prof-village" value={village} onChange={(e) => setVillage(e.target.value)} className="ms-input" />
            </div>
            <div>
              <label htmlFor="prof-lang" className="mb-1 block text-sm font-semibold">Preferred Language</label>
              <select
                id="prof-lang"
                value={language}
                onChange={(e) => setLanguage(e.target.value as LangCode)}
                className="ms-input"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="mr">मराठी (Marathi)</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={saving} className="ms-btn-primary">
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}
