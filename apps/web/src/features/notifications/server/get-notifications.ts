import 'server-only';
import { notificationRoutes, type NotificationPreferences } from '@r2t/contracts';
import { serverApi } from '@/shared/api/server';

export const getNotifications = () => serverApi.call(notificationRoutes.list);
export const getUnreadCount = async (): Promise<number> => (await serverApi.call(notificationRoutes.unreadCount).catch(() => ({ unread: 0 }))).unread;
export const getAlertPreferences = (): Promise<NotificationPreferences> => serverApi.call(notificationRoutes.preferences);
