"use client";

import React, { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import { useDispatch } from "react-redux";
import {
  HiOutlineHome,
  HiOutlineUser,
  HiOutlineLockClosed,
  HiEye,
  HiEyeSlash,
} from "react-icons/hi2";
import InputFields from "@/components/InputFields";
import ActionButton from "@/components/actionButton";
import store from "@/store";
import { login } from "@/store/actions/auth";
import {
  AUTH_SESSION_KEY,
  getRoleHomePath,
  parseSessionUser,
} from "@/utils/authSession";

interface LoginFormInputs {
  UserName: string;
  Password: string;
}

export default function LoginPage() {
  const router = useRouter();
  const dispatch = useDispatch<typeof store.dispatch>();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormInputs>({
    defaultValues: {
      UserName: "adminUser",
      Password: "password123",
    },
  });

  useEffect(() => {
    const user = parseSessionUser(sessionStorage.getItem(AUTH_SESSION_KEY));
    if (user) router.replace(getRoleHomePath(user.role));
  }, [router]);

  const onSubmit = async (formData: LoginFormInputs) => {
    setIsLoading(true);
    setLoginError("");
    try {
      const user = await dispatch(
        login({ username: formData.UserName, password: formData.Password }),
      ).unwrap();
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ user }));
      router.replace(getRoleHomePath(user.role));
    } catch (error) {
      setLoginError(
        typeof error === "string"
          ? error
          : "Unable to sign in. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col items-center justify-center bg-[#0a121e] bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(14,165,233,0.18),rgba(255,255,255,0))] p-4 sm:p-8">
      {/* Brand Header */}
      <header className="mb-8 flex flex-col items-center text-center">
        <div className="mb-4 grid size-14 place-items-center rounded-2xl bg-[#0ea5e9] text-white shadow-xl shadow-sky-500/30">
          <HiOutlineHome className="size-7" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white">
          IRS Management
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Roofing &amp; HVAC Management Portal
        </p>
      </header>

      {/* Login Card */}
      <section className="w-full max-w-md rounded-3xl border border-slate-700/60 bg-[#0d1726]/95 p-6 shadow-2xl sm:p-8 backdrop-blur-md">
        <div className="mb-6">
          <h2 className="text-xl font-bold text-white">Sign In</h2>
          <p className="mt-1 text-sm text-slate-400">
            Sign in with your account to open the correct portal
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <InputFields
            label="User Name"
            fieldName="UserName"
            control={control}
            error={errors.UserName}
            rules={{ required: "User Name is required" }}
            placeholder="Enter user name"
            variant="dark"
            leftIcon={HiOutlineUser}
          />

          <InputFields
            label="Password"
            fieldName="Password"
            control={control}
            error={errors.Password}
            rules={{ required: "Password is required" }}
            placeholder="Enter password"
            type={showPassword ? "text" : "password"}
            variant="dark"
            leftIcon={HiOutlineLockClosed}
            rightAdornment={
              <button
                type="button"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((v) => !v)}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer"
              >
                {showPassword ? (
                  <HiEyeSlash className="size-4" />
                ) : (
                  <HiEye className="size-4" />
                )}
              </button>
            }
          />

          <ActionButton
            type="submit"
            isLoading={isLoading}
            label={isLoading ? "Signing in…" : "Sign In"}
            className="w-full rounded-2xl py-3.5 font-bold shadow-lg shadow-sky-500/25 mt-2"
          />
          {loginError && (
            <p role="alert" className="text-center text-sm text-rose-400">
              {loginError}
            </p>
          )}
        </form>

        <p className="mt-6 border-t border-slate-800 pt-5 text-center text-xs text-slate-500">
          Demo accounts (password: <strong className="text-slate-400">password123</strong>):{" "}
          adminUser, clientUser, custodianUser
        </p>
      </section>

      <p className="mt-8 text-center text-xs text-slate-600">
        &copy; 2026 IRS. All rights reserved.
      </p>
    </div>
  );
}
