"use client";

import React, { useEffect, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import store from "@/store";
import { logoutUser, saveUserData } from "@/store/reducers/auth-slice";
import {
  AUTH_SESSION_KEY,
  getRoleHomePath,
  parseSessionUser,
  type UserRole,
} from "@/utils/authSession";

const subscribeToSession = () => () => {};
const getServerSession = () => false;

export default function SessionGuard({
  role,
  children,
}: {
  role: UserRole;
  children: React.ReactNode;
}) {
  const dispatch = useDispatch<typeof store.dispatch>();
  const router = useRouter();
  const authorized = useSyncExternalStore(
    subscribeToSession,
    () =>
      parseSessionUser(sessionStorage.getItem(AUTH_SESSION_KEY))?.role === role,
    getServerSession,
  );

  useEffect(() => {
    const user = parseSessionUser(sessionStorage.getItem(AUTH_SESSION_KEY));

    if (!user) {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
      dispatch(logoutUser());
      router.replace("/login");
      return;
    }

    dispatch(saveUserData({ user }));

    if (user.role !== role) {
      router.replace(getRoleHomePath(user.role));
    }
  }, [dispatch, role, router]);

  if (!authorized) return null;
  return <>{children}</>;
}
