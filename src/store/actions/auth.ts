import { createAsyncThunk } from "@reduxjs/toolkit";
import users from "../../data/users.json";
import { uiActions } from "../reducers/ui-slice";
import type { AuthUser, UserRole } from "../../utils/authSession";

interface LoginCredentials {
  username: string;
  password: string;
}

function isUserRole(role: string): role is UserRole {
  return role === "Admin" || role === "client" || role === "custodian";
}

export const login = createAsyncThunk<
  AuthUser,
  LoginCredentials,
  { rejectValue: string }
>("auth/login", async ({ username, password }, thunkAPI) => {
  const matchedUser = users.find(
    (user) =>
      user.username.toLowerCase() === username.trim().toLowerCase() &&
      user.password === password,
  );

  if (!matchedUser || !isUserRole(matchedUser.role)) {
    thunkAPI.dispatch(
      uiActions.showNotification({
        status: "error",
        title: "Sign in failed",
        message: "Check the username and password and try again.",
      }),
    );
    return thunkAPI.rejectWithValue("Invalid username or password.");
  }

  const authenticatedUser: AuthUser = {
    username: matchedUser.username,
    name: matchedUser.name,
    role: matchedUser.role,
  };

  thunkAPI.dispatch(
    uiActions.showNotification({
      status: "success",
      title: "Authorized!",
      message: `Welcome to IRS, ${authenticatedUser.name}.`,
    }),
  );
  return authenticatedUser;
});
