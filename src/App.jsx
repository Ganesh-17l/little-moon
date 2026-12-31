import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SURPRISE_CONFIG } from './config/surpriseConfig';
import {
  disposeAudio,
  playCountdownTick,
  playGardenTransition,
  playMidnightBell,
  playNotificationChime,
  playUnmuteAck,
  setAudioMuted,
  unlockAudio,
} from './utils/chimeAudio';
import {
  isLocalNotificationsAvailable,
  listenToNotificationTaps,
  scheduleMidnightNotification,
} from './utils/localNotifications';
import CountdownScene from './components/CountdownScene';
import AmbientCanvas from './components/AmbientCanvas';
import CountdownStage from './components/CountdownStage';
import NotificationStage from './components/NotificationStage';
import LetterScene from './components/LetterScene';
import FloatingFlowerGarden from './components/FloatingFlowerGarden';
import FinaleScene from './components/FinaleScene';
import styles from './App.module.css';

const TARGET_MS = Date.parse(SURPRISE_CONFIG.targetIso);

function getCountdownSnapshot(nowMs) {
  const totalSeconds = Math.max(0, Math.floor((TARGET_MS - nowMs) / 1000));
  return {
    isComplete: nowMs >= TARGET_MS,
    days: Math.floor(totalSeconds / 86400),
    hours: Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

export default function App() {
  const [stage, setStage] = useState(() =>
    Date.now() >= TARGET_MS ? 'notification' : 'countdown'
  );
  const [countdown, setCountdown] = useState(() => getCountdownSnapshot(Date.now()));
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [finaleKey, setFinaleKey] = useState(0);
  const [isTransitioningToGarden, setIsTransitioningToGarden] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [alertScheduled, setAlertScheduled] = useState(false);
  const [notifToast, setNotifToast] = useState('');
  const isNative = useMemo(() => isLocalNotificationsAvailable(), []);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const midnightFiredRef = useRef(false);
  const soundEnabledRef = useRef(false);
  const gardenTransitionRef = useRef(null);
  const notifSoundTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const showToast = useCallback((message) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setNotifToast(message);
    toastTimerRef.current = window.setTimeout(() => {
      setNotifToast('');
      toastTimerRef.current = null;
    }, 3600);
  }, []);

  const clearGardenTransition = useCallback(() => {
    if (gardenTransitionRef.current !== null) {
      window.clearTimeout(gardenTransitionRef.current);
      gardenTransitionRef.current = null;
    }
    setIsTransitioningToGarden(false);
  }, []);

  const clearNotifSoundTimer = useCallback(() => {
    if (notifSoundTimerRef.current !== null) {
      window.clearTimeout(notifSoundTimerRef.current);
      notifSoundTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (gardenTransitionRef.current !== null) {
        window.clearTimeout(gardenTransitionRef.current);
        gardenTransitionRef.current = null;
      }
      clearNotifSoundTimer();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = null;
      }
      disposeAudio();
    };
  }, [clearNotifSoundTimer]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event) => setPrefersReducedMotion(event.matches);

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
      return () => mq.removeEventListener('change', handleChange);
    }
    mq.addListener(handleChange);
    return () => mq.removeListener(handleChange);
  }, []);

  const triggerMidnightCelebration = useCallback(
    (forceReplay = false) => {
      if (midnightFiredRef.current && !forceReplay) return;
      midnightFiredRef.current = true;
      setBurstTrigger((c) => c + 1);
      clearNotifSoundTimer();

      if (soundEnabledRef.current) {
        playMidnightBell();
        notifSoundTimerRef.current = window.setTimeout(() => {
          if (soundEnabledRef.current) playNotificationChime();
          notifSoundTimerRef.current = null;
        }, 260);
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([35, 25, 50]);
      }
    },
    [clearNotifSoundTimer]
  );

  const enterNotification = useCallback(
    (forceReplay = false) => {
      clearGardenTransition();
      clearNotifSoundTimer();
      setStage('notification');
      if (forceReplay) {
        setReplayKey((k) => k + 1);
      }
      triggerMidnightCelebration(forceReplay);
    },
    [clearGardenTransition, clearNotifSoundTimer, triggerMidnightCelebration]
  );

  // Live countdown loop strictly tied to real Date.now() vs targetIso
  useEffect(() => {
    if (stage !== 'countdown') return undefined;

    const tick = (playTick = false) => {
      const next = getCountdownSnapshot(Date.now());
      setCountdown(next);
      if (next.isComplete) {
        setStage('notification');
        triggerMidnightCelebration(false);
        return true;
      }
      if (playTick && soundEnabledRef.current) {
        const secsLeft = next.days * 86400 + next.hours * 3600 + next.minutes * 60 + next.seconds;
        playCountdownTick(secsLeft <= 10 && secsLeft > 0);
      }
      return false;
    };

    if (tick(false)) return undefined;

    const intervalId = window.setInterval(() => {
      if (tick(true)) {
        window.clearInterval(intervalId);
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [stage, triggerMidnightCelebration]);

  useEffect(() => {
    if (stage === 'notification' && !midnightFiredRef.current) {
      triggerMidnightCelebration(false);
    }
  }, [stage, triggerMidnightCelebration]);

  // Open directly to Stage 2 when user taps the native Android/iOS midnight notification
  useEffect(() => {
    return listenToNotificationTaps(() => {
      enterNotification(true);
    });
  }, [enterNotification]);

  const handleScheduleMidnight = useCallback(async () => {
    const res = await scheduleMidnightNotification({
      targetIso: SURPRISE_CONFIG.targetIso,
      title: SURPRISE_CONFIG.notification.title,
      body: SURPRISE_CONFIG.notification.quote,
    });
    if (res.ok) {
      setAlertScheduled(true);
      showToast('Midnight alert set for 2027');
    } else if (res.reason === 'native-only') {
      showToast('Install APK to schedule on-device alerts');
    } else if (res.reason === 'plugin-missing') {
      showToast('Update/rebuild APK with Gradle sync first');
    } else if (res.reason === 'past') {
      showToast('Midnight has already passed');
    } else if (res.reason === 'denied') {
      showToast('Enable notifications in Android Settings');
    } else {
      showToast(
        res.detail ? `Schedule error: ${res.detail}` : 'Could not schedule alert'
      );
    }
  }, [showToast]);

  const handleToggleSound = useCallback(async () => {
    if (!soundEnabledRef.current) {
      const ok = await unlockAudio();
      if (ok) {
        setAudioMuted(false);
        setSoundEnabled(true);
        playUnmuteAck();
      }
    } else {
      setAudioMuted(true);
      setSoundEnabled(false);
    }
  }, []);

  const handleOpenSurprise = useCallback(async () => {
    clearGardenTransition();
    clearNotifSoundTimer();
    if (soundEnabledRef.current) {
      await unlockAudio();
    }
    setStage('letter');
  }, [clearGardenTransition, clearNotifSoundTimer]);

  const handleStartYear = useCallback(async () => {
    clearGardenTransition();
    clearNotifSoundTimer();
    if (soundEnabledRef.current) {
      await unlockAudio();
      playGardenTransition();
    }
    if (prefersReducedMotion || stage === 'garden') {
      setStage('garden');
      return;
    }

    // Dissolve parchment into golden sparks while crossfading into Stage 4 meadow
    setIsTransitioningToGarden(true);
    gardenTransitionRef.current = window.setTimeout(() => {
      setStage('garden');
      gardenTransitionRef.current = window.setTimeout(() => {
        setIsTransitioningToGarden(false);
        gardenTransitionRef.current = null;
      }, 620);
    }, 340);
  }, [clearGardenTransition, clearNotifSoundTimer, prefersReducedMotion, stage]);

  const handleEnterFinale = useCallback(() => {
    clearGardenTransition();
    clearNotifSoundTimer();
    setFinaleKey((k) => k + 1);
    setStage('finale');
  }, [clearGardenTransition, clearNotifSoundTimer]);

  const handleReplayNotification = useCallback(() => {
    enterNotification(true);
  }, [enterNotification]);

  const showCelestial = stage === 'countdown' || stage === 'notification';

  return (
    <div className={styles.appShell}>
      {/* Stages 1 & 2: dedicated living celestial twilight sky */}
      {showCelestial && (
        <>
          <CountdownScene
            blurred={stage === 'notification'}
            prefersReducedMotion={prefersReducedMotion}
          />
          <AmbientCanvas
            mood="twilight"
            burstTrigger={burstTrigger}
            prefersReducedMotion={prefersReducedMotion}
            className={styles.ambientCanvas}
          />
        </>
      )}

      {stage === 'countdown' && (
        <CountdownStage
          countdown={countdown}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          isNative={isNative}
          alertScheduled={alertScheduled}
          onEnableAlert={handleScheduleMidnight}
        />
      )}

      {stage === 'notification' && (
        <NotificationStage key={replayKey} onOpen={handleOpenSurprise} />
      )}

      {/* Stage 3: dedicated warm candlelit stationery desk + 3-page letter */}
      {stage === 'letter' && (
        <LetterScene
          soundEnabled={soundEnabled}
          onEnterGarden={handleStartYear}
          onReplayNotification={handleReplayNotification}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}

      {/* Stage 4: true edge-to-edge fullscreen Three.js sunset-to-starlight valley */}
      {stage === 'garden' && (
        <FloatingFlowerGarden
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onReadNoteAgain={handleOpenSurprise}
          onEnterFinale={handleEnterFinale}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}

      {/* Stage 5: clean sky-lantern wish release & film-grade final end section */}
      {stage === 'finale' && (
        <FinaleScene
          key={finaleKey}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onReadLetter={handleOpenSurprise}
          onRevisitGarden={handleStartYear}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}

      {/* Soft amber-plum dissolve veil bridging Stage 3 -> Stage 4 */}
      <div
        className={`${styles.duskVeil} ${isTransitioningToGarden ? styles.duskVeilVisible : ''}`}
        aria-hidden="true"
      />

      {notifToast && (
        <div className={styles.notifToast} role="status" aria-live="polite">
          {notifToast}
        </div>
      )}
    </div>
  );
}
