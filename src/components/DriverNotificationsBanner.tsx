import React, { useEffect, useState } from 'react';
import { apiRequest } from '../services/apiClient';

interface DriverNotification {
  id: string;
  bookingId: string;
  senderName: string;
  senderPhone: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export const DriverNotificationsBanner: React.FC = () => {
  const [notifications, setNotifications] = useState<DriverNotification[]>([]);

  const loadNotifications = async () => {
    try {
      const list = await apiRequest<DriverNotification[]>('/api/driver/notifications');
      if (Array.isArray(list)) {
        setNotifications(list);
      }
    } catch {
      // Ignorer si non connecté
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = async () => {
    await apiRequest('/api/driver/notifications/read', { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  if (notifications.length === 0) return null;

  return (
    <section className="mb-6 bg-white border border-[#E4E4E7] rounded-[8px] p-4 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-[#09090B]">
            Messages &amp; Affectations reçues
          </span>
          {unreadCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-[#0F4C81] text-white text-[11px] font-semibold tabular-nums">
              {unreadCount} nouveau{unreadCount > 1 ? 'x' : ''}
            </span>
          )}
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="text-xs font-medium text-[#0F4C81] hover:underline"
          >
            Tout marquer comme lu
          </button>
        )}
      </div>

      <div className="space-y-2">
        {notifications.slice(0, 5).map((notif) => (
          <div
            key={notif.id}
            className={`p-3 rounded-[6px] border text-xs ${
              notif.read
                ? 'bg-[#FAFAFA] border-[#E4E4E7] text-[#52525B]'
                : 'bg-white border-[#0F4C81]/40 text-[#09090B]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="font-semibold text-[#09090B]">{notif.title}</strong>
              <span className="text-[11px] text-[#71717A] tabular-nums">
                {new Date(notif.createdAt).toLocaleString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
            <p className="mt-1 leading-relaxed">{notif.message}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
