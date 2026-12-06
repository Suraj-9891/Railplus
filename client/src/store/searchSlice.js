import { createSlice } from '@reduxjs/toolkit';
import { getTomorrowIso } from '../utils/formatters';

const loadRecentLocal = () => {
  try {
    return JSON.parse(localStorage.getItem('railpulse_recent_searches') || '[]');
  } catch {
    return [];
  }
};

const searchSlice = createSlice({
  name: 'search',
  initialState: {
    fromStation: { code: 'NDLS', name: 'New Delhi' },
    toStation: { code: 'BCT', name: 'Mumbai Central' },
    journeyDate: getTomorrowIso(),
    travelClass: '3A',
    quota: 'TQ',
    recentSearches: loadRecentLocal(),
    selectedTrainForBooking: null,
  },
  reducers: {
    setSearchParams(state, action) {
      Object.assign(state, action.payload);
    },
    swapStations(state) {
      const prevFrom = state.fromStation;
      state.fromStation = state.toStation;
      state.toStation = prevFrom;
    },
    addRecentSearch(state, action) {
      const entry = action.payload;
      const filtered = state.recentSearches.filter(
        (s) => !(s.fromCode === entry.fromCode && s.toCode === entry.toCode)
      );
      state.recentSearches = [entry, ...filtered].slice(0, 6);
      try {
        localStorage.setItem('railpulse_recent_searches', JSON.stringify(state.recentSearches));
      } catch {
        // Ignore storage errors
      }
    },
    setSelectedTrainForBooking(state, action) {
      state.selectedTrainForBooking = action.payload;
    },
  },
});

export const {
  setSearchParams,
  swapStations,
  addRecentSearch,
  setSelectedTrainForBooking,
} = searchSlice.actions;
export default searchSlice.reducer;
