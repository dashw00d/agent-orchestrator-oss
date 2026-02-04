/**
 * useBlockerAlert - Custom hook to play notification sound when blockers appear
 * 
 * Monitors blocker count and plays alert sound when new blockers are detected.
 * Prevents duplicate alerts by tracking previous count and only alerting on increase.
 * 
 * @param blockerCount - Current number of active blockers
 * @returns Object with methods to play/test alert sound
 * 
 * @example
 * ```tsx
 * const { testAlert } = useBlockerAlert(blockers.length);
 * // Sound plays automatically when blockers.length increases
 * ```
 */

import { useEffect, useRef } from 'react';

interface UseBlockerAlertReturn {
  /** Manually trigger alert sound (for testing) */
  testAlert: () => void;
  /** Check if audio is supported */
  isSupported: boolean;
}

interface UseBlockerAlertOptions {
  /** Whether sound alerts are enabled (default: true) */
  soundEnabled?: boolean;
}

/**
 * Play notification sound using Web Audio API
 * Creates a pleasant two-tone beep (E5 → C5) to grab attention
 */
const playAlertSound = (): void => {
  try {
    const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);

    // Two-tone alert: E5 (659 Hz) → C5 (523 Hz)
    oscillator.frequency.setValueAtTime(659, audioContext.currentTime);
    oscillator.frequency.setValueAtTime(523, audioContext.currentTime + 0.15);

    // Envelope: Quick attack, sustained, quick release
    gainNode.gain.setValueAtTime(0, audioContext.currentTime);
    gainNode.gain.linearRampToValueAtTime(0.3, audioContext.currentTime + 0.05);
    gainNode.gain.setValueAtTime(0.3, audioContext.currentTime + 0.25);
    gainNode.gain.linearRampToValueAtTime(0, audioContext.currentTime + 0.35);

    oscillator.start(audioContext.currentTime);
    oscillator.stop(audioContext.currentTime + 0.35);

    // Cleanup
    setTimeout(() => {
      audioContext.close();
    }, 500);
  } catch (error) {
    console.warn('Failed to play blocker alert sound:', error);
  }
};

/**
 * Hook to monitor blockers and play alert sound when they increase
 */
export const useBlockerAlert = (
  blockerCount: number,
  options: UseBlockerAlertOptions = {}
): UseBlockerAlertReturn => {
  const { soundEnabled = true } = options;
  const previousCountRef = useRef<number>(0);
  const isFirstRenderRef = useRef<boolean>(true);

  useEffect(() => {
    // Skip if sound is disabled
    if (!soundEnabled) {
      previousCountRef.current = blockerCount;
      return;
    }

    // Skip alert on first render (initial load)
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      previousCountRef.current = blockerCount;
      return;
    }

    // Play alert only when blocker count increases (new blocker added)
    if (blockerCount > previousCountRef.current && blockerCount > 0) {
      playAlertSound();
    }

    previousCountRef.current = blockerCount;
  }, [blockerCount, soundEnabled]);

  return {
    testAlert: playAlertSound,
    isSupported: typeof AudioContext !== 'undefined' || typeof (window as any).webkitAudioContext !== 'undefined',
  };
};
