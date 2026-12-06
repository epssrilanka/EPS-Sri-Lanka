export interface BrowserNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return Notification.permission;
  } catch {
    return 'unsupported';
  }
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted' || Notification.permission === 'denied') {
      return Notification.permission;
    }
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}

export function playSupportAlertChime(isPriority = false): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = isPriority ? [880, 1174.66] : [659.25, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.08, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.22);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.24);
    });

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore autoplay AudioContext restrictions before interaction
  }
}

export async function sendBrowserNotification(
  payload: BrowserNotificationPayload
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  let perm = Notification.permission;
  if (perm !== 'granted') {
    return false;
  }

  try {
    const n = new Notification(payload.title, {
      body: payload.body,
      tag: payload.tag || 'eps-support-chat',
      silent: false,
    });
    n.onclick = () => {
      try {
        window.focus();
        payload.onClick?.();
        n.close();
      } catch {
        // Ignore focus error
      }
    };
    return true;
  } catch {
    // Fallback via active ServiceWorker registration if constructor is restricted
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) {
          await reg.showNotification(payload.title, {
            body: payload.body,
            tag: payload.tag || 'eps-support-chat',
          });
          return true;
        }
      }
    } catch {
      // Ignore SW notification failure
    }
    return false;
  }
}
