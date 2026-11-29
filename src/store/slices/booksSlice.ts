import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { BookApiService } from '../../services/apiService';
import { Book } from '../../types';

export type StockFilter = 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
export type StaffBookSort = 'stock-asc' | 'newest' | 'price-asc' | 'price-desc';

interface BooksState {
  items: Book[];
  loading: boolean;
  submitting: boolean;
  aiGeneratingDesc: boolean;
  aiSuggestingRestock: boolean;
  error: string | null;
  searchQuery: string;
  categoryFilter: string;
  stockFilter: StockFilter;
  sortBy: StaffBookSort;
  restockTargetBook: Book | null;
}

const initialState: BooksState = {
  items: [],
  loading: false,
  submitting: false,
  aiGeneratingDesc: false,
  aiSuggestingRestock: false,
  error: null,
  searchQuery: '',
  categoryFilter: 'Tất cả',
  stockFilter: 'all',
  sortBy: 'stock-asc',
  restockTargetBook: null,
};

const extractErrorMsg = (err: any, fallback: string) =>
  err?.response?.data?.error || err?.message || fallback;

export const fetchStaffBooks = createAsyncThunk(
  'staffBooks/fetchAll',
  async (_, { rejectWithValue }) => {
    try {
      return await BookApiService.getBooks();
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Không thể tải danh sách kho sách'));
    }
  }
);

export const createStaffBook = createAsyncThunk(
  'staffBooks/create',
  async (bookData: Omit<Book, 'id'>, { rejectWithValue }) => {
    try {
      return await BookApiService.createBook(bookData);
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Lỗi khi thêm sách mới'));
    }
  }
);

export const updateStaffBook = createAsyncThunk(
  'staffBooks/update',
  async (
    { id, data }: { id: string; data: Partial<Book> },
    { rejectWithValue }
  ) => {
    try {
      return await BookApiService.updateBook(id, data);
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Lỗi khi cập nhật thông tin sách'));
    }
  }
);

export const deleteStaffBook = createAsyncThunk(
  'staffBooks/delete',
  async (id: string, { rejectWithValue }) => {
    try {
      await BookApiService.deleteBook(id);
      return id;
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Không thể xóa sách này'));
    }
  }
);

export const restockStaffBook = createAsyncThunk(
  'staffBooks/restock',
  async (
    { id, quantity, note }: { id: string; quantity: number; note?: string },
    { rejectWithValue }
  ) => {
    try {
      return await BookApiService.restockBook(id, quantity, note);
    } catch (err: any) {
      return rejectWithValue(extractErrorMsg(err, 'Lỗi khi nhập kho bổ sung'));
    }
  }
);

export const generateBookDescriptionAI = createAsyncThunk(
  'staffBooks/generateAiDescription',
  async (
    payload: {
      title: string;
      author?: string;
      category?: string;
      source: string;
    },
    { rejectWithValue }
  ) => {
    try {
      return await BookApiService.generateBookDescription(payload);
    } catch (err: any) {
      return rejectWithValue(
        extractErrorMsg(err, 'Không thể tạo mô tả bằng AI lúc này')
      );
    }
  }
);

export const getRestockAiSuggestion = createAsyncThunk(
  'staffBooks/getRestockAiSuggestion',
  async (bookId: string, { rejectWithValue }) => {
    try {
      return await BookApiService.getRestockAiSuggestion(bookId);
    } catch (err: any) {
      return rejectWithValue(
        extractErrorMsg(err, 'Không thể lấy gợi ý AI lúc này')
      );
    }
  }
);

const booksSlice = createSlice({
  name: 'staffBooks',
  initialState,
  reducers: {
    setStaffBookSearch(state, action: PayloadAction<string>) {
      state.searchQuery = action.payload;
    },
    setStaffBookCategory(state, action: PayloadAction<string>) {
      state.categoryFilter = action.payload;
    },
    setStaffStockFilter(state, action: PayloadAction<StockFilter>) {
      state.stockFilter = action.payload;
    },
    setStaffBookSort(state, action: PayloadAction<StaffBookSort>) {
      state.sortBy = action.payload;
    },
    openRestockModal(state, action: PayloadAction<Book>) {
      state.restockTargetBook = action.payload;
    },
    closeRestockModal(state) {
      state.restockTargetBook = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchStaffBooks.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchStaffBooks.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchStaffBooks.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(createStaffBook.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(createStaffBook.fulfilled, (state, action) => {
        state.submitting = false;
        state.items = [action.payload, ...state.items];
      })
      .addCase(createStaffBook.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload as string;
      })
      .addCase(updateStaffBook.pending, (state) => {
        state.submitting = true;
        state.error = null;
      })
      .addCase(updateStaffBook.fulfilled, (state, action) => {
        state.submitting = false;
        state.items = state.items.map((b) =>
          b.id === action.payload.id ? action.payload : b
        );
      })
      .addCase(updateStaffBook.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload as string;
      })
      .addCase(deleteStaffBook.fulfilled, (state, action) => {
        state.items = state.items.filter((b) => b.id !== action.payload);
      })
      .addCase(restockStaffBook.pending, (state) => {
        state.submitting = true;
      })
      .addCase(restockStaffBook.fulfilled, (state, action) => {
        state.submitting = false;
        state.items = state.items.map((b) =>
          b.id === action.payload.book.id ? action.payload.book : b
        );
        state.restockTargetBook = null;
      })
      .addCase(restockStaffBook.rejected, (state, action) => {
        state.submitting = false;
        state.error = action.payload as string;
      })
      .addCase(generateBookDescriptionAI.pending, (state) => {
        state.aiGeneratingDesc = true;
      })
      .addCase(generateBookDescriptionAI.fulfilled, (state) => {
        state.aiGeneratingDesc = false;
      })
      .addCase(generateBookDescriptionAI.rejected, (state) => {
        state.aiGeneratingDesc = false;
      })
      .addCase(getRestockAiSuggestion.pending, (state) => {
        state.aiSuggestingRestock = true;
      })
      .addCase(getRestockAiSuggestion.fulfilled, (state) => {
        state.aiSuggestingRestock = false;
      })
      .addCase(getRestockAiSuggestion.rejected, (state) => {
        state.aiSuggestingRestock = false;
      });
  },
});

export const {
  setStaffBookSearch,
  setStaffBookCategory,
  setStaffStockFilter,
  setStaffBookSort,
  openRestockModal,
  closeRestockModal,
} = booksSlice.actions;

export default booksSlice.reducer;
