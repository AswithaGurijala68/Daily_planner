import { apiRequest } from '../api/client';

export function isNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function getBrowserPermissionStatus(): NotificationPermission | 'unsupported' {
  if (!isNotificationSupported()) return 'unsupported';
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch (err) {
    console.error('[sw] Registration failed:', err);
    return null;
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isNotificationSupported()) return 'unsupported';
  const result = await Notification.requestPermission();
  return result;
}

export async function subscribeToWebPush(): Promise<{
  ok: boolean;
  reason?: string;
  endpoint?: string;
}> {
  if (!isPushSupported()) {
    return { ok: false, reason: 'Web Push is not supported in this browser.' };
  }

  const perm = Notification.permission === 'granted'
    ? 'granted'
    : await Notification.requestPermission();

  if (perm !== 'granted') {
    return {
      ok: false,
      reason:
        perm === 'denied'
          ? 'Browser notification permission is blocked. Please allow notifications in your browser site settings.'
          : 'Notification permission was dismissed.',
    };
  }

  const registration = await registerServiceWorker();
  if (!registration) {
    return { ok: false, reason: 'Service Worker could not be registered.' };
  }

  await navigator.serviceWorker.ready;

  const { publicKey } = await apiRequest<{ publicKey: string }>('/notifications/vapid-public-key');
  if (!publicKey) {
    return { ok: false, reason: 'Server VAPID public key is unavailable.' };
  }

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
    });
  }

  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
    return { ok: false, reason: 'Browser returned an incomplete push subscription.' };
  }

  await apiRequest('/notifications/push/subscribe', {
    method: 'POST',
    body: JSON.stringify({
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
    }),
  });

  return { ok: true, endpoint: json.endpoint };
}

export type PushInitStatus =
  | 'checking'
  | 'subscribed'
  | 'needs_permission'
  | 'denied'
  | 'unsupported'
  | 'error';

/**
 * Automatically initializes Service Worker and refreshes/registers Web Push
 * when browser permission is already granted, without showing intrusive prompts.
 */
export async function autoInitializeWebPush(): Promise<{
  status: PushInitStatus;
  reason?: string;
}> {
  if (!isPushSupported()) {
    return { status: 'unsupported', reason: 'Web Push is not supported in this browser.' };
  }

  const registration = await registerServiceWorker();
  if (!registration) {
    return { status: 'error', reason: 'Service Worker could not be registered.' };
  }

  const perm = Notification.permission;
  if (perm === 'denied') {
    return {
      status: 'denied',
      reason: 'Notifications are blocked in your browser site settings.',
    };
  }

  if (perm !== 'granted') {
    return { status: 'needs_permission' };
  }

  try {
    await navigator.serviceWorker.ready;
    const { publicKey } = await apiRequest<{ publicKey: string }>('/notifications/vapid-public-key');
    if (!publicKey) {
      return { status: 'error', reason: 'Server VAPID public key is unavailable.' };
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey) as BufferSource,
      });
    }

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { status: 'error', reason: 'Incomplete browser push subscription.' };
    }

    await apiRequest('/notifications/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      }),
    });

    return { status: 'subscribed' };
  } catch (err) {
    return {
      status: 'error',
      reason: err instanceof Error ? err.message : 'Unable to sync push subscription.',
    };
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  if (!('serviceWorker' in navigator)) {
    await apiRequest('/notifications/push/unsubscribe', { method: 'POST', body: '{}' });
    return;
  }
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  const endpoint = subscription?.endpoint;
  if (subscription) {
    await subscription.unsubscribe();
  }
  await apiRequest('/notifications/push/unsubscribe', {
    method: 'POST',
    body: JSON.stringify(endpoint ? { endpoint } : {}),
  });
}

export function showBrowserNotification(title: string, body: string, tag: string): boolean {
  if (!isNotificationSupported() || Notification.permission !== 'granted') return false;
  try {
    new Notification(title, {
      body,
      icon: '/icons/icon-192.png',
      tag,
    });
    return true;
  } catch {
    return false;
  }
}
