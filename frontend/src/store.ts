import { create } from 'zustand';
import type { User, Notification } from './types';
import { authApi, notificationApi } from './api';

interface AppState {
  user: User | null;
  token: string | null;
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;

  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => void;
  fetchMe: () => Promise<void>;
  fetchNotifications: () => Promise<void>;
  markNotificationRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
}

export const useStore = create<AppState>((set, get) => ({
  user: null,
  token: localStorage.getItem('token'),
  notifications: [],
  unreadCount: 0,
  loading: false,

  login: async (email, password) => {
    set({ loading: true });
    try {
      const res = await authApi.login({ email, password });
      localStorage.setItem('token', res.data.token);
      set({ user: res.data.user, token: res.data.token, loading: false });
      get().fetchNotifications();
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  register: async (data) => {
    set({ loading: true });
    try {
      const res = await authApi.register(data);
      localStorage.setItem('token', res.data.token);
      set({ user: res.data.user, token: res.data.token, loading: false });
    } catch (e) {
      set({ loading: false });
      throw e;
    }
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null, notifications: [], unreadCount: 0 });
  },

  fetchMe: async () => {
    if (!get().token) return;
    try {
      const res = await authApi.me();
      set({ user: res.data });
    } catch (e) {
      set({ user: null, token: null });
      localStorage.removeItem('token');
    }
  },

  fetchNotifications: async () => {
    if (!get().token) return;
    try {
      const [notificationsRes, unreadRes] = await Promise.all([
        notificationApi.list(),
        notificationApi.unreadCount(),
      ]);
      set({
        notifications: notificationsRes.data,
        unreadCount: unreadRes.data.count,
      });
    } catch (e) {
      console.error('Failed to fetch notifications', e);
    }
  },

  markNotificationRead: async (id) => {
    try {
      await notificationApi.markRead(id);
      set((state) => ({
        notifications: state.notifications.map((n) =>
          n.id === id ? { ...n, isRead: true } : n
        ),
        unreadCount: Math.max(0, state.unreadCount - 1),
      }));
    } catch (e) {
      console.error(e);
    }
  },

  markAllRead: async () => {
    try {
      await notificationApi.markAllRead();
      set((state) => ({
        notifications: state.notifications.map((n) => ({ ...n, isRead: true })),
        unreadCount: 0,
      }));
    } catch (e) {
      console.error(e);
    }
  },
}));
