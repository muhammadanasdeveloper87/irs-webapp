'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import Card from '@/components/card/Card';
import ActionButton from '@/components/actionButton';
import { clientPortalInvitationsApi, type ClientPortalInvitationInfo } from '@/services/client-portal-invitations.service';
import { getApiErrorMessage } from '@/services/auth.service';

function ClientSetPasswordContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get('token') || '';
  const [invitation, setInvitation] = useState<ClientPortalInvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setError('The password setup link is missing its security token.');
      setLoading(false);
      return;
    }
    clientPortalInvitationsApi.validate(token)
      .then((info) => { if (!cancelled) setInvitation(info); })
      .catch((requestError: unknown) => { if (!cancelled) setError(getApiErrorMessage(requestError)); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (password.length < 12) {
      setError('Password must be at least 12 characters long.');
      return;
    }
    if (password.length > 128) {
      setError('Password must be 128 characters or fewer.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await clientPortalInvitationsApi.accept(token, password);
      setAccepted(true);
    } catch (requestError) {
      setError(getApiErrorMessage(requestError));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <Card padding="p-7 sm:p-9" className="w-full max-w-lg border border-slate-200 shadow-sm">
        {loading ? (
          <div className="py-10 text-center text-sm font-medium text-slate-500">Checking your secure link…</div>
        ) : accepted ? (
          <div className="space-y-4 text-center">
            <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">✓</div>
            <h1 className="text-2xl font-extrabold text-slate-900">Client portal activated</h1>
            <p className="text-sm text-slate-600">Your password has been saved. You can now sign in to the IRS Client Portal using your email address and the password you just created.</p>
            <ActionButton label="Go to sign in" className="w-full" onClick={() => router.push('/login')} />
          </div>
        ) : invitation ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-sky-600">IRS Client Portal</p>
              <h1 className="mt-2 text-2xl font-extrabold text-slate-900">Create your password</h1>
              <p className="mt-2 text-sm text-slate-600">Set up secure access for {invitation.organizationName}.</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm">
              <div className="font-semibold text-slate-900">{invitation.name}</div>
              <div className="mt-1 text-slate-500">{invitation.email}</div>
            </div>
            <div>
              <label htmlFor="client-new-password" className="mb-1.5 block text-xs font-semibold text-slate-700">New password</label>
              <input id="client-new-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-sky-500" placeholder="At least 12 characters" />
            </div>
            <div>
              <label htmlFor="client-confirm-password" className="mb-1.5 block text-xs font-semibold text-slate-700">Confirm password</label>
              <input id="client-confirm-password" type="password" autoComplete="new-password" minLength={12} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-xl border border-slate-200 px-3.5 py-3 text-sm outline-none focus:border-sky-500" placeholder="Enter the same password again" />
            </div>
            {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
            <ActionButton label="Set password" type="submit" className="w-full" isLoading={saving} />
          </form>
        ) : (
          <div className="space-y-4 text-center">
            <h1 className="text-2xl font-extrabold text-slate-900">Password setup unavailable</h1>
            <p role="alert" className="text-sm text-rose-700">{error || 'This link is invalid, expired, or has already been used.'}</p>
            <p className="text-sm text-slate-500">Contact your service administrator and ask them to send a new password setup link.</p>
            <Link href="/login" className="text-sm font-semibold text-sky-600 hover:underline">Return to sign in</Link>
          </div>
        )}
      </Card>
    </main>
  );
}

export default function ClientSetPasswordPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading secure password setup…</main>}>
      <ClientSetPasswordContent />
    </Suspense>
  );
}
