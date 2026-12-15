import type { AppLanguage } from '../types/carHisab';

let audioCtx: AudioContext | null = null;
let wakeLockSentinel: WakeLockSentinel | null = null;

function getSpeechLangCode(language: AppLanguage): string {
  switch (language) {
    case 'BANGLA':
      return 'bn-BD';
    case 'HINDI':
      return 'hi-IN';
    case 'TAMIL':
      return 'ta-IN';
    case 'URDU':
      return 'ur-PK';
    default:
      return 'en-US';
  }
}

export function playAttentionChime(isHeavyAlert: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) {
      audioCtx = new AudioContextCtor();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;
    const freqs = isHeavyAlert ? [660, 880, 660] : [523.25, 659.25];
    freqs.forEach((freq, idx) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);
      gain.gain.setValueAtTime(0.001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.1);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.11);
    });
  } catch {
    // Audio playback is best-effort
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors
  }
}

export function speakTrafficAdvice(
  text: string,
  language: AppLanguage,
  options?: {
    withChime?: boolean;
    isHeavyAlert?: boolean;
    onSpeakingChange?: (speaking: boolean) => void;
  },
): boolean {
  if (!text.trim()) return false;
  if (options?.withChime) {
    playAttentionChime(Boolean(options.isHeavyAlert));
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  const doSpeak = () => {
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      const targetLang = getSpeechLangCode(language);
      const voices = window.speechSynthesis.getVoices();
      const prefix = targetLang.split('-')[0];
      const matchedVoice =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(prefix));

      if (matchedVoice) {
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang;
      } else {
        utterance.lang = targetLang;
      }

      utterance.rate = language === 'BANGLA' ? 0.94 : 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;

      utterance.onstart = () => options?.onSpeakingChange?.(true);
      utterance.onend = () => options?.onSpeakingChange?.(false);
      utterance.onerror = () => options?.onSpeakingChange?.(false);

      window.speechSynthesis.speak(utterance);
    } catch {
      options?.onSpeakingChange?.(false);
    }
  };

  try {
    const voices = window.speechSynthesis.getVoices();
    if (voices.length === 0 && 'onvoiceschanged' in window) {
      window.speechSynthesis.onvoiceschanged = () => {
        doSpeak();
        window.speechSynthesis.onvoiceschanged = null;
      };
      window.setTimeout(doSpeak, 300);
    } else {
      doSpeak();
    }
    return true;
  } catch {
    options?.onSpeakingChange?.(false);
    return false;
  }
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendTrafficNotification(title: string, body: string, tag: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      tag,
      icon: '/pwa-192x192.png',
      renotify: true,
    } as NotificationOptions);
  } catch {
    // Ignore browser restrictions on foreground notifications
  }
}

export async function acquireDriveWakeLock(): Promise<void> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  try {
    if (!wakeLockSentinel) {
      wakeLockSentinel = await navigator.wakeLock.request('screen');
      wakeLockSentinel.addEventListener('release', () => {
        wakeLockSentinel = null;
      });
    }
  } catch {
    // WakeLock may be unavailable or denied in background tabs
  }
}

export async function releaseDriveWakeLock(): Promise<void> {
  if (!wakeLockSentinel) return;
  try {
    await wakeLockSentinel.release();
  } catch {
    // Ignore release error
  } finally {
    wakeLockSentinel = null;
  }
}
