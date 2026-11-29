import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BookApiService } from '../../services/apiService';
import {
  DashboardStats,
  InventoryLog,
  ReportRange,
} from '../../types';
import { restockStaffBook } from './booksSlice';

interface StatsState {
  range: ReportRange;
  stats: DashboardStats | null;
  inventoryLogs: InventoryLog[];
  loading: boolean;
  logsLoading: boolean;
  isLogsModalOpen: boolean;
  error: string | null;
}

const initialState: StatsState = {
  range: '7d',
  stats: null,
  inventoryLogs: [],
  loading: false,
  logsLoading: false,
  isLogsModalOpen: false,
  error: null,
};

export const fetchStaffStats = createAsyncThunk(
  'staffStats/fetchStats',
  async (range: ReportRange, { rejectWithValue }) => {
    try {
      return await BookApiService.getDashboardStats(range);
    } catch (err: any) {
      return rejectWithValue(
        err?.response?.data?.error || err?.message || 'Không thể tải báo cáo thống kê'
      );
    }
  }
);

export const fetchInventoryLogs = createAsyncThunk(
  'staffStats/fetchLogs',
  async (_, { rejectWithValue }) => {
    try {
      return await BookApiService.getInventoryLogs();
    } catch (err: any) {
      return rejectWithValue(
        err?.response?.data?.error || err?.message || 'Không thể tải lịch sử nhập kho'
      );
    }
  }
);

const statsSlice = createSlice({
  name: 'staffStats',
  initialState,
  reducers: {
    setReportRange(state, action: PayloadAction<ReportRange>) {
      state.range = action.payload;
    },
    openInventoryLogsModal(state) {
      state.isLogsModalOpen = true;
    },
    closeInventoryLogsModal(state) {
      state.isLogsModalOpen = false;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStaffStats.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStaffStats.fulfilled, (state, action) => {
        state.loading = false;
        state.stats = action.payload;
      })
      .addCase(fetchStaffStats.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchInventoryLogs.pending, (state) => {
        state.logsLoading = true;
      })
      .addCase(fetchInventoryLogs.fulfilled, (state, action) => {
        state.logsLoading = false;
        state.inventoryLogs = action.payload;
      })
      .addCase(fetchInventoryLogs.rejected, (state) => {
        state.logsLoading = false;
      })
      .addCase(restockStaffBook.fulfilled, (state, action) => {
        if (action.payload.log) {
          state.inventoryLogs = [action.payload.log, ...state.inventoryLogs];
        }
      });
  },
});

export const {
  setReportRange,
  openInventoryLogsModal,
  closeInventoryLogsModal,
} = statsSlice.actions;

export default statsSlice.reducer;
