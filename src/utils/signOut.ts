import { authApi } from '@/services/auth.service';
import { AUTH_LOGOUT_MARKER, AUTH_SESSION_KEY } from '@/utils/authSession';
import { logoutUser } from '@/store/reducers/auth-slice';

type RouterLike = { replace: (href: string) => void; refresh?: () => void };
type DispatchLike = (action: ReturnType<typeof logoutUser>) => unknown;

let signOutInProgress = false;

export async function signOut(dispatch: DispatchLike, router: RouterLike): Promise<void> {
  if (signOutInProgress) return;
  signOutInProgress = true;

  // Set the marker synchronously, before the network request starts. Login
  // page and Axios interceptor use it to suppress automatic session restore.
  try {
    sessionStorage.setItem(AUTH_LOGOUT_MARKER, '1');
  } catch {
    // Auth service also keeps an in-memory logout lock.
  }

  try {
    await authApi.logout();
  } catch (error) {
    // Do not silently pretend the server session was revoked. Local access is
    // still cleared, and the logout marker prevents a background re-login.
    console.error('[IRS Auth] Logout API request failed:', error);
  } finally {
    try {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // Continue with local Redux cleanup.
    }
    dispatch(logoutUser());
    router.replace('/login');
    router.refresh?.();
    signOutInProgress = false;
  }
}
