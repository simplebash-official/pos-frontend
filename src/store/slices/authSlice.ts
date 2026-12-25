import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { STORAGE_KEYS } from '@/constants/storage';
import { USER_ROLES, UserRole } from '@/constants/roles';
import { getMeApi } from '@/features/auth/api/authApi';
import type { AuthUser, UserPreferences } from '@/features/auth/types';

export type { AuthUser };

interface AuthState {
  user: AuthUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  isLoading: boolean;
  isLocked: boolean;
  /** The saved sign-in could not be checked, because the server did not answer. */
  isServerUnreachable: boolean;
}

const savedToken =
  typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN) : null;

const initialState: AuthState = {
  user: null,
  token: savedToken,
  isAuthenticated: Boolean(savedToken),
  isInitialized: !savedToken,
  isLoading: false,
  isLocked: false,
  isServerUnreachable: false,
};

/** Too many requests, or the server gave up waiting: worth asking again. */
const TRY_AGAIN_STATUSES = [408, 429];

/** Only an answer from the server that refuses the sign-in ends it. */
const isSignInRefused = (error: unknown): boolean => {
  const status = (error as { statusCode?: number }).statusCode;
  return (
    status !== undefined && status >= 400 && status < 500 && !TRY_AGAIN_STATUSES.includes(status)
  );
};

/**
 * Checks the saved sign-in with the server. A refusal signs the person out; no
 * answer (a dropped connection, a server fault) keeps the token and marks the
 * server unreachable, so `RequireAuth` can offer to try again. There is no
 * cached session: nothing opens until the server has answered.
 */
export const initializeAuth = createAsyncThunk(
  'auth/initializeAuth',
  async (_, { dispatch, getState }) => {
    const state = getState() as { auth: AuthState };
    if (state.auth.isLoading || (state.auth.isInitialized && state.auth.user)) {
      return;
    }

    const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    if (!token) {
      dispatch(setInitialized(true));
      return;
    }

    dispatch(setLoading(true));
    dispatch(setServerUnreachable(false));

    try {
      const user = await getMeApi();
      dispatch(setUser(user));
    } catch (error) {
      console.warn('Failed to restore authentication session:', error);
      dispatch(isSignInRefused(error) ? logout() : setServerUnreachable(true));
    } finally {
      dispatch(setLoading(false));
      dispatch(setInitialized(true));
    }
  }
);

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginSuccess: (state, action: PayloadAction<{ user: AuthUser; token: string }>) => {
      state.user = action.payload.user;
      state.token = action.payload.token;
      state.isAuthenticated = true;
      state.isInitialized = true;
      state.isLoading = false;
      state.isLocked = false;
      state.isServerUnreachable = false;
      localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, action.payload.token);
    },
    setUser: (state, action: PayloadAction<AuthUser>) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isInitialized = true;
      state.isLoading = false;
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
      state.isLoading = false;
      state.isLocked = false;
      state.isServerUnreachable = false;
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    },
    setInitialized: (state, action: PayloadAction<boolean>) => {
      state.isInitialized = action.payload;
    },
    setServerUnreachable: (state, action: PayloadAction<boolean>) => {
      state.isServerUnreachable = action.payload;
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.isLoading = action.payload;
    },
    lockPOS: (state) => {
      state.isLocked = true;
    },
    unlockPOS: (state) => {
      state.isLocked = false;
    },
    setUserPreferences: (state, action: PayloadAction<UserPreferences>) => {
      if (state.user) {
        state.user.preferences = { ...state.user.preferences, ...action.payload };
      }
    },
  },
});

export const {
  loginSuccess,
  setUser,
  logout,
  setInitialized,
  setLoading,
  lockPOS,
  unlockPOS,
  setUserPreferences,
  setServerUnreachable,
} = authSlice.actions;

export const selectAuthUser = (state: { auth: AuthState }) => state.auth.user;
// Defaults to the least-privileged role, not Admin — a null/not-yet-loaded
// user should never briefly render as if it were the most powerful role.
export const selectUserRole = (state: { auth: AuthState }): UserRole =>
  (state.auth.user?.role as UserRole) || USER_ROLES.STAFF;
export const selectUserPermissions = (state: { auth: AuthState }): string[] =>
  state.auth.user?.permissions ?? [];
export const selectIsAuthenticated = (state: { auth: AuthState }) => state.auth.isAuthenticated;
export const selectIsAuthInitialized = (state: { auth: AuthState }) => state.auth.isInitialized;
export const selectIsAuthLoading = (state: { auth: AuthState }) => state.auth.isLoading;
export const selectIsServerUnreachable = (state: { auth: AuthState }) =>
  state.auth.isServerUnreachable;
export const selectIsPOSLocked = (state: { auth: AuthState }) => state.auth.isLocked;

export default authSlice.reducer;
