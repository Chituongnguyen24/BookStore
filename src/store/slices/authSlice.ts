import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BookApiService } from '../../services/apiService';
import { AuthUser } from '../../types';

const AUTH_STORAGE_KEY = '@bookstore_auth_user_v1';

export type AuthModalMode = 'login' | 'register';

interface AuthState {
  currentUser: AuthUser | null;
  hydrated: boolean;
  isModalOpen: boolean;
  mode: AuthModalMode;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  currentUser: null,
  hydrated: false,
  isModalOpen: false,
  mode: 'login',
  loading: false,
  error: null,
};

const extractError = (err: any, fallback: string) =>
  err?.response?.data?.error || err?.message || fallback;

export const hydrateAuthSession = createAsyncThunk(
  'auth/hydrate',
  async () => {
    try {
      const raw = await AsyncStorage.getItem(AUTH_STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as AuthUser;
    } catch {
      return null;
    }
  }
);

export const loginUnifiedThunk = createAsyncThunk(
  'auth/login',
  async (
    { identifier, password }: { identifier: string; password: string },
    { rejectWithValue }
  ) => {
    try {
      const user = await BookApiService.loginUnified(identifier, password);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      return user;
    } catch (err: any) {
      return rejectWithValue(
        extractError(err, 'Tài khoản hoặc mật khẩu không chính xác')
      );
    }
  }
);

export const registerCustomerThunk = createAsyncThunk(
  'auth/register',
  async (
    payload: {
      name: string;
      phone: string;
      email?: string;
      address?: string;
      password: string;
      deviceCustomerId?: string;
    },
    { rejectWithValue }
  ) => {
    try {
      const user = await BookApiService.registerCustomer(payload);
      await AsyncStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(user));
      return user;
    } catch (err: any) {
      return rejectWithValue(
        extractError(err, 'Không thể đăng ký tài khoản lúc này')
      );
    }
  }
);

export const logoutUnifiedThunk = createAsyncThunk('auth/logout', async () => {
  try {
    await AsyncStorage.removeItem(AUTH_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    openAuthModal(state, action: PayloadAction<AuthModalMode | undefined>) {
      state.mode = action.payload || 'login';
      state.error = null;
      state.isModalOpen = true;
    },
    closeAuthModal(state) {
      state.isModalOpen = false;
      state.error = null;
    },
    setAuthMode(state, action: PayloadAction<AuthModalMode>) {
      state.mode = action.payload;
      state.error = null;
    },
    clearAuthError(state) {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(hydrateAuthSession.fulfilled, (state, action) => {
        state.hydrated = true;
        state.currentUser = action.payload;
      })
      .addCase(hydrateAuthSession.rejected, (state) => {
        state.hydrated = true;
      })
      .addCase(loginUnifiedThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(loginUnifiedThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.currentUser = action.payload;
        state.isModalOpen = false;
      })
      .addCase(loginUnifiedThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(registerCustomerThunk.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerCustomerThunk.fulfilled, (state, action) => {
        state.loading = false;
        state.currentUser = action.payload;
        state.isModalOpen = false;
      })
      .addCase(registerCustomerThunk.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(logoutUnifiedThunk.fulfilled, (state) => {
        state.currentUser = null;
      });
  },
});

export const {
  openAuthModal,
  closeAuthModal,
  setAuthMode,
  clearAuthError,
} = authSlice.actions;

export default authSlice.reducer;
