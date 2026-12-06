import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { api } from '../services/api';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (page = 1, { rejectWithValue }) => {
    try {
      const res = await api.get(`/notifications?page=${page}&limit=20`);
      return res.data.data;
    } catch (err) {
      return rejectWithValue(err.message);
    }
  }
);

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: {
    items: [],
    unreadCount: 0,
    loading: false,
  },
  reducers: {
    pushLiveNotification(state, action) {
      state.items = [action.payload, ...state.items].slice(0, 50);
      state.unreadCount += 1;
    },
    markLocalRead(state, action) {
      const id = action.payload;
      const item = state.items.find((n) => n._id === id);
      if (item && !item.isRead) {
        item.isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllLocalRead(state) {
      state.items.forEach((n) => {
        n.isRead = true;
      });
      state.unreadCount = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.items = action.payload.items || [];
        state.unreadCount = action.payload.unreadCount || 0;
        state.loading = false;
      })
      .addCase(fetchNotifications.rejected, (state) => {
        state.loading = false;
      });
  },
});

export const { pushLiveNotification, markLocalRead, markAllLocalRead } = notificationSlice.actions;
export default notificationSlice.reducer;
