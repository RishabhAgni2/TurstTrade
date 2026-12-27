import { createSlice } from '@reduxjs/toolkit';

const uiSlice = createSlice({
  name: 'ui',
  initialState: { sidebarOpen: false, theme: 'light', notifications: [] },
  reducers: {
    toggleSidebar:     (s) => { s.sidebarOpen = !s.sidebarOpen; },
    setNotifications:  (s, a) => { s.notifications = a.payload; },
    addNotification:   (s, a) => {
      const notification = { ...a.payload, id: a.payload._id || a.payload.id || Date.now(), read: Boolean(a.payload.readAt || a.payload.read) };
      if (!s.notifications.some(n => n.id === notification.id)) s.notifications.unshift(notification);
    },
    markAllRead:       (s) => { s.notifications = s.notifications.map(n => ({ ...n, read: true, readAt: n.readAt || new Date().toISOString() })); },
    clearNotification: (s, a) => { s.notifications = s.notifications.filter(n => n.id !== a.payload); },
  },
});

export const { toggleSidebar, setNotifications, addNotification, markAllRead, clearNotification } = uiSlice.actions;
export default uiSlice.reducer;
