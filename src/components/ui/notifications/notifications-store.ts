/**
 * Backward-compatible notification facade.
 *
 * Delegates all calls to the Coss UI toastManager under the hood so that
 * existing call sites (40+) continue to work without any code changes.
 * Toasts now auto-dismiss after 4500ms and gain smooth stacking animations.
 */
import { toastManager } from '@/components/ui/toast';

export type Notification = {
  id: string;
  type: 'info' | 'warning' | 'success' | 'error';
  title: string;
  message?: string;
};

type NotificationsStore = {
  notifications: Notification[];
  addNotification: (notification: Omit<Notification, 'id'>) => void;
  dismissNotification: (id: string) => void;
};

/**
 * Zustand-compatible hook facade. Returns addNotification / dismissNotification
 * that seamlessly delegate to the Base UI toastManager.
 *
 * The returned `notifications` array is always empty — toast state is now
 * managed internally by Base UI's Toast.Provider. This preserves type
 * compatibility for any code that reads the array shape.
 */
export const useNotifications = (): NotificationsStore => ({
  notifications: [],
  addNotification: (notification) => {
    toastManager.add({
      title: notification.title,
      description: notification.message,
      type: notification.type,
      timeout: 4500,
    });
  },
  dismissNotification: (id) => {
    toastManager.close(id);
  },
});

// Also export a static version for use outside React (e.g., Axios interceptors)
useNotifications.getState = () => ({
  notifications: [],
  addNotification: (notification: Omit<Notification, 'id'>) => {
    toastManager.add({
      title: notification.title,
      description: notification.message,
      type: notification.type,
      timeout: 4500,
    });
  },
  dismissNotification: (id: string) => {
    toastManager.close(id);
  },
});
