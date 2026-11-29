import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BookApiService } from '../../services/apiService';
import { Order, OrderStatus } from '../../types';

interface OrdersState {
  items: Order[];
  loading: boolean;
  updatingId: string | null;
  error: string | null;
  statusFilter: string;
  searchQuery: string;
  selectedOrder: Order | null;
}

const initialState: OrdersState = {
  items: [],
  loading: false,
  updatingId: null,
  error: null,
  statusFilter: 'Tất cả',
  searchQuery: '',
  selectedOrder: null,
};

const extractErrorMsg = (err: any, fallback: string) =>
  err?.response?.data?.error || err?.message || fallback;

export const fetchStaffOrders = createAsyncThunk(
  'staffOrders/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      return await BookApiService.getOrders();
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Không thể tải danh sách đơn hàng'));
    }
  }
);

export const changeStaffOrderStatus = createAsyncThunk(
  'staffOrders/changeStatus',
  async (
    {
      orderId,
      status,
      cancelReason,
    }: { orderId: string; status: OrderStatus; cancelReason?: string },
    { rejectWithValue }
  ) => {
    try {
      return await BookApiService.updateOrderStatus(orderId, status, cancelReason);
    } catch (err: any) {
      return rejectWithValue(
        extractErrorMsg(err, 'Không thể cập nhật trạng thái đơn hàng')
      );
    }
  }
);

const ordersSlice = createSlice({
  name: 'staffOrders',
  initialState,
  reducers: {
    setStaffOrderStatusFilter(state, action: PayloadAction<string>) {
      state.statusFilter = action.payload;
    },
    setStaffOrderSearch(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    openStaffOrderDetail(state, action: PayloadAction<Order>) {
      state.selectedOrder = action.payload;
    },
    closeStaffOrderDetail(state) {
      state.selectedOrder = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStaffOrders.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStaffOrders.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
        if (state.selectedOrder) {
          const refreshed = action.payload.find(
            (o) => o.id === state.selectedOrder?.id
          );
          if (refreshed) {
            state.selectedOrder = refreshed;
          }
        }
      })
      .addCase(fetchStaffOrders.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(changeStaffOrderStatus.pending, (state, action) => {
        state.updatingId = action.meta.arg.orderId;
      })
      .addCase(changeStaffOrderStatus.fulfilled, (state, action) => {
        state.updatingId = null;
        state.items = state.items.map((o) =>
          o.id === action.payload.id ? action.payload : o
        );
        if (state.selectedOrder?.id === action.payload.id) {
          state.selectedOrder = action.payload;
        }
      })
      .addCase(changeStaffOrderStatus.rejected, (state, action) => {
        state.updatingId = null;
        state.error = action.payload as string;
      });
  },
});

export const {
  setStaffOrderStatusFilter,
  setStaffOrderSearch,
  openStaffOrderDetail,
  closeStaffOrderDetail,
} = ordersSlice.actions;

export default ordersSlice.reducer;
