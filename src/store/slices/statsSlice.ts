import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BookApiService } from '../../services/apiService';
import {
  AiDashboardInsight,
  DashboardStats,
  InventoryLog,
  ReportRange,
} from '../../types';
import { restockStaffBook } from './booksSlice';

interface StatsState {
  range: ReportRange;
  stats: DashboardStats | null;
  inventoryLogs: InventoryLog[];
  aiInsight: AiDashboardInsight | null;
  aiLoading: boolean;
  aiError: string | null;
  loading: boolean;
  logsLoading: boolean;
  isLogsModalOpen: boolean;
  error: string | null;
}

const initialState: StatsState = {
  range: '7d',
  stats: null,
  inventoryLogs: [],
  aiInsight: null,
  aiLoading: false,
  aiError: null,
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

export const fetchDashboardAiInsight = createAsyncThunk(
  'staffStats/fetchAiInsight',
  async (range: ReportRange, { rejectWithValue }) => {
    try {
      return await BookApiService.getDashboardAiInsight(range);
    } catch (err: any) {
      return rejectWithValue(
        err?.response?.data?.error || err?.message || 'Không thể phân tích bằng AI lúc này'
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
      .addCase(fetchDashboardAiInsight.pending, (state) => {
        state.aiLoading = true;
        state.aiError = null;
      })
      .addCase(fetchDashboardAiInsight.fulfilled, (state, action) => {
        state.aiLoading = false;
        state.aiInsight = action.payload;
      })
      .addCase(fetchDashboardAiInsight.rejected, (state, action) => {
        state.aiLoading = false;
        state.aiError = action.payload as string;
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
