'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useDispatch } from 'react-redux';
import store from '@/store';
import { logoutUser, saveUserData } from '@/store/reducers/auth-slice';
import {
  AUTH_SESSION_KEY,
  getRoleHomePath,
  isExplicitLogoutPending,
  type AuthUser,
  type UserRole,
} from '@/utils/authSession';
import { authApi, mapApiRole } from '@/services/auth.service';

export default function SessionGuard({
  role,
  children,
}: {
  role: UserRole | UserRole[];
  children: React.ReactNode;
}) {
  const dispatch = useDispatch<typeof store.dispatch>();
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    const verifySession = async () => {
      // Explicit logout wins over any stale cookie or in-flight page request.
      if (isExplicitLogoutPending()) {
        sessionStorage.removeItem(AUTH_SESSION_KEY);
        dispatch(logoutUser());
        router.replace('/login');
        if (active) setChecking(false);
        return;
      }

      try {
        const response = await authApi.me();
        const user: AuthUser = {
          id: response.user.id,
          username: response.user.username,
          name: response.user.name,
          role: mapApiRole(response.user.role),
          clientId: response.user.clientId,
        };

        if (!active || isExplicitLogoutPending()) return;
        const allowedRoles = Array.isArray(role) ? role : [role];
        if (!allowedRoles.includes(user.role)) {
          sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ user }));
          dispatch(saveUserData({ user }));
          router.replace(getRoleHomePath(user.role));
          return;
        }

        sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ user }));
        dispatch(saveUserData({ user }));
        setAuthorized(true);
      } catch {
        if (!active) return;
        sessionStorage.removeItem(AUTH_SESSION_KEY);
        dispatch(logoutUser());
        router.replace('/login');
      } finally {
        if (active) setChecking(false);
      }
    };

    void verifySession();
    return () => { active = false; };
  }, [dispatch, role, router]);

  if (checking || !authorized) {
    return (
      <div className="flex min-h-[45vh] items-center justify-center text-sm text-slate-500" role="status">
        Checking your IRS session…
      </div>
    );
  }
  return <>{children}</>;
}
