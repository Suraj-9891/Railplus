import { createSlice } from '@reduxjs/toolkit';

const getInitialTheme = () => {
  try {
    const saved = localStorage.getItem('railpulse_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // Ignore storage error
  }
  return 'light';
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    theme: getInitialTheme(),
    publicConfig: {
      platformServiceFeeFlat: 40,
      platformServiceFeePercent: 1.5,
      platformFeeGstPercent: 18,
      tatkalAcOpenTimeIST: '10:00',
      tatkalNonAcOpenTimeIST: '11:00',
      maxTatkalPassengers: 4,
      bookingProviderMode: 'sandbox',
      railkitConfigured: null,
      bannerAnnouncement: '',
    },
  },
  reducers: {
    toggleTheme(state) {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('railpulse_theme', state.theme);
      } catch {
        // Ignore
      }
    },
    setPublicConfig(state, action) {
      state.publicConfig = { ...state.publicConfig, ...action.payload };
    },
  },
});

export const { toggleTheme, setPublicConfig } = uiSlice.actions;
export default uiSlice.reducer;
