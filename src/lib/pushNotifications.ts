import { supabase } from './supabase';

/**
 * Push notification utilities for Snet Learning Hub.
 *
 * Uses the Web Push API via a service worker (public/sw.js).
 * Subscriptions are stored in the `push_subscriptions` Supabase table so the
 * backend (or Edge Function) can send targeted notifications.
 */

/** Check if browser supports push notifications */
export function isPushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Get the current permission state */
export function getPushPermission(): NotificationPermission {
  if (!isPushSupported()) return 'denied';
  return Notification.permission;
}

/** Register the service worker (idempotent) */
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    return reg;
  } catch (err) {
    console.error('SW registration failed:', err);
    return null;
  }
}

/** Request notification permission from user */
export async function requestPushPermission(): Promise<boolean> {
  if (!isPushSupported()) return false;
  const result = await Notification.requestPermission();
  return result === 'granted';
}

/**
 * Subscribe to push notifications and save the subscription in Supabase.
 * Returns true on success.
 */
export async function subscribeToPush(userId: string, schoolId?: string): Promise<boolean> {
  try {
    const reg = await registerServiceWorker();
    if (!reg) return false;

    const granted = await requestPushPermission();
    if (!granted) return false;

    // Get VAPID public key from env (set in Vite config or .env)
    const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
    if (!vapidPublicKey) {
      console.warn('VITE_VAPID_PUBLIC_KEY not set — push subscription skipped');
      // Still show local notifications
      return true;
    }

    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
    });

    // Save to Supabase
    const subJson = subscription.toJSON();
    await supabase.from('push_subscriptions').upsert(
      {
        user_id: userId,
        school_id: schoolId || null,
        endpoint: subJson.endpoint,
        p256dh: subJson.keys?.p256dh || '',
        auth: subJson.keys?.auth || '',
        created_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    );

    return true;
  } catch (err) {
    console.error('Push subscription failed:', err);
    return false;
  }
}

/** Unsubscribe from push and remove from DB */
export async function unsubscribeFromPush(userId: string): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await sub.unsubscribe();
    await supabase.from('push_subscriptions').delete().eq('user_id', userId);
  } catch (err) {
    console.error('Push unsubscribe failed:', err);
  }
}

/** Show a local notification (no server round-trip) */
export async function showLocalNotification(
  title: string,
  body: string,
  options?: { url?: string; tag?: string },
): Promise<void> {
  if (Notification.permission !== 'granted') return;

  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(title, {
    body,
    icon: '/android-chrome-192x192.png',
    badge: '/favicon.ico',
    tag: options?.tag || 'snet-local',
    data: { url: options?.url || '/' },
  });
}

/** Convert URL-safe base64 to Uint8Array for VAPID key */
function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const arr = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) arr[i] = rawData.charCodeAt(i);
  return arr;
}
