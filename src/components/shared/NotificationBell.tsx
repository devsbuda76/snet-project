import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import {
  isPushSupported,
  getPushPermission,
  subscribeToPush,
  unsubscribeFromPush,
  registerServiceWorker,
} from '@/lib/pushNotifications';
import { Bell, BellOff, BellRing, Loader2, X } from 'lucide-react';

/**
 * Notification bell icon with push notification opt-in/out.
 * Shows a badge when there's a pending permission request.
 * Renders in the dashboard header area.
 */
const NotificationBell = () => {
  const { user, school } = useAuth();
  const [supported] = useState(isPushSupported);
  const [permission, setPermission] = useState<NotificationPermission>(getPushPermission);
  const [loading, setLoading] = useState(false);
  const [showPopover, setShowPopover] = useState(false);

  // Register SW on mount
  useEffect(() => {
    if (supported) registerServiceWorker();
  }, [supported]);

  const handleEnable = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    const ok = await subscribeToPush(user.id, school?.id);
    setPermission(getPushPermission());
    setLoading(false);
    if (ok) setShowPopover(false);
  }, [user?.id, school?.id]);

  const handleDisable = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    await unsubscribeFromPush(user.id);
    setPermission(getPushPermission());
    setLoading(false);
    setShowPopover(false);
  }, [user?.id]);

  if (!supported) return null;

  const isEnabled = permission === 'granted';

  return (
    <div className="relative">
      <button
        onClick={() => setShowPopover(!showPopover)}
        className={`relative p-2 rounded-lg transition-colors ${
          isEnabled
            ? 'text-primary hover:bg-primary/10'
            : 'text-muted-foreground hover:bg-muted/50'
        }`}
        title={isEnabled ? 'Notifications enabled' : 'Enable notifications'}
      >
        {isEnabled ? <BellRing size={18} /> : <Bell size={18} />}
        {permission === 'default' && (
          <span className="absolute top-1 right-1 w-2 h-2 bg-amber-500 rounded-full" />
        )}
      </button>

      {showPopover && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setShowPopover(false)} />
          <div className="absolute right-0 top-full mt-2 w-72 bg-background border border-border rounded-xl shadow-xl z-50 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-bold text-foreground">Push Notifications</h3>
              <button onClick={() => setShowPopover(false)} className="text-muted-foreground hover:text-foreground">
                <X size={14} />
              </button>
            </div>

            {isEnabled ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 text-emerald-600">
                  <BellRing size={14} />
                  <p className="text-xs font-medium">Notifications are enabled</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  You'll receive alerts for attendance, grades, announcements, and messages.
                </p>
                <button
                  onClick={handleDisable}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-muted/50 text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 size={12} className="animate-spin" /> : <BellOff size={12} />}
                  Disable Notifications
                </button>
              </div>
            ) : permission === 'denied' ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2 p-2 rounded-lg bg-destructive/10 text-destructive">
                  <BellOff size={14} />
                  <p className="text-xs font-medium">Notifications blocked</p>
                </div>
                <p className="text-xs text-muted-foreground">
                  You've blocked notifications. To re-enable, click the lock icon in your browser's address bar and allow notifications.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-muted-foreground">
                  Get real-time alerts for attendance, grades, announcements, and messages.
                </p>
                <button
                  onClick={handleEnable}
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-primary text-white hover:bg-primary/90 transition-colors disabled:opacity-50"
                >
                  {loading ? <Loader2 size={12} className="animate-spin" /> : <Bell size={12} />}
                  Enable Notifications
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default NotificationBell;
