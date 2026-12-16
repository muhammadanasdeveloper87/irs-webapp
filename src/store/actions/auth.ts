import { createAsyncThunk } from '@reduxjs/toolkit';
import { uiActions } from '../reducers/ui-slice';
import type { AuthUser } from '@/utils/authSession';
import { authApi, getApiErrorMessage, mapApiRole } from '@/services/auth.service';

interface LoginCredentials {
  username: string;
  password: string;
}

export const login = createAsyncThunk<
  AuthUser,
  LoginCredentials,
  { rejectValue: string }
>('auth/login', async ({ username, password }, thunkAPI) => {
  try {
    const response = await authApi.login(username, password);
    const authenticatedUser: AuthUser = {
      id: response.user.id,
      username: response.user.username,
      name: response.user.name,
      role: mapApiRole(response.user.role),
      clientId: response.user.clientId,
    };

    if (authenticatedUser.role === 'Manager' || authenticatedUser.role === 'Worker') {
      await authApi.logout().catch(() => undefined);
      return thunkAPI.rejectWithValue('Manager and Worker accounts must sign in through the IRS Team Mobile App.');
    }

    thunkAPI.dispatch(uiActions.showNotification({
      status: 'success',
      title: 'Signed in',
      message: `Welcome to IRS, ${authenticatedUser.name}.`,
    }));
    return authenticatedUser;
  } catch (error) {
    const message = getApiErrorMessage(error);
    thunkAPI.dispatch(uiActions.showNotification({
      status: 'error',
      title: 'Sign in failed',
      message,
    }));
    return thunkAPI.rejectWithValue(message);
  }
});
