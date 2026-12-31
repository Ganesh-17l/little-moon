import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

export const NOTIFICATION_CHANNEL_ID = 'new-year-2027';
export const MIDNIGHT_NOTIFICATION_ID = 20270101;

export function isNativeApp() {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function isLocalNotificationsAvailable() {
  try {
    return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('LocalNotifications');
  } catch {
    return false;
  }
}

async function ensureChannel() {
  if (!isLocalNotificationsAvailable()) return;
  try {
    if (Capacitor.getPlatform() !== 'android') return;
    await LocalNotifications.createChannel({
      id: NOTIFICATION_CHANNEL_ID,
      name: 'New Year 2027',
      description: 'Midnight New Year surprise notification',
      importance: 4, // High — heads-up lock-screen alert
      visibility: 1, // Public on lock screen
      vibration: true,
      lights: true,
      lightColor: '#F6D2A2',
    });
  } catch {
    // Ignore channel errors on unsupported OS versions
  }
}

export async function requestNotificationPermission() {
  if (isNativeApp()) {
    if (!Capacitor.isPluginAvailable('LocalNotifications')) {
      return { status: 'plugin-missing' };
    }
    try {
      const current = await LocalNotifications.checkPermissions();
      if (current.display === 'granted') return { status: 'granted' };
      const req = await LocalNotifications.requestPermissions();
      return { status: req.display === 'granted' ? 'granted' : 'denied' };
    } catch (err) {
      return { status: 'unsupported', detail: err?.message || String(err) };
    }
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { status: 'unsupported' };
  }
  try {
    if (window.Notification.permission === 'granted') return { status: 'granted' };
    if (window.Notification.permission === 'denied') return { status: 'denied' };
    const result = await window.Notification.requestPermission();
    return { status: result === 'granted' ? 'granted' : 'denied' };
  } catch (err) {
    return { status: 'unsupported', detail: err?.message || String(err) };
  }
}

export async function scheduleMidnightNotification({ targetIso, title, body }) {
  if (!isNativeApp()) {
    return { ok: false, reason: 'native-only' };
  }

  if (!Capacitor.isPluginAvailable('LocalNotifications')) {
    return { ok: false, reason: 'plugin-missing' };
  }

  const targetMs = Date.parse(targetIso);
  if (Number.isNaN(targetMs) || targetMs <= Date.now()) {
    return { ok: false, reason: 'past' };
  }

  const perm = await requestNotificationPermission();
  if (perm.status !== 'granted') {
    return { ok: false, reason: perm.status, detail: perm.detail };
  }

  await ensureChannel();

  try {
    await LocalNotifications.cancel({ notifications: [{ id: MIDNIGHT_NOTIFICATION_ID }] });
  } catch {
    // Safe to ignore if nothing was previously scheduled
  }

  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: MIDNIGHT_NOTIFICATION_ID,
          title,
          body,
          schedule: {
            at: new Date(targetMs),
            allowWhileIdle: true,
          },
          channelId: NOTIFICATION_CHANNEL_ID,
          extra: { stage: 'notification', kind: 'midnight' },
        },
      ],
    });
    return { ok: true, scheduledAt: new Date(targetMs).toISOString() };
  } catch (err) {
    return { ok: false, reason: 'schedule-failed', detail: err?.message || String(err) };
  }
}

export function listenToNotificationTaps(onTap) {
  if (!isLocalNotificationsAvailable()) return () => {};

  let disposed = false;
  let listenerHandle = null;

  Promise.resolve(
    LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
      if (disposed) return;
      onTap?.(event?.notification?.extra || {});
    })
  )
    .then((handle) => {
      if (disposed) {
        handle?.remove?.().catch?.(() => {});
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {
      // Safely ignore listener registration failure
    });

  return () => {
    disposed = true;
    listenerHandle?.remove?.().catch?.(() => {});
  };
}
