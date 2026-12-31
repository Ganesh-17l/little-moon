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
import CountdownScene from './components/CountdownScene';
import AmbientCanvas from './components/AmbientCanvas';
import CountdownStage from './components/CountdownStage';
import NotificationStage from './components/NotificationStage';
import LetterScene from './components/LetterScene';
import FloatingFlowerGarden from './components/FloatingFlowerGarden';
import FinaleScene from './components/FinaleScene';
import PreviewBar from './components/PreviewBar';
import styles from './App.module.css';

const TARGET_MS = Date.parse(SURPRISE_CONFIG.targetIso);
const VALID_PREVIEWS = ['notification', 'letter', 'garden', 'finale', 'end'];

function getPreviewStage() {
  if (typeof window === 'undefined') return null;
  const param = new URLSearchParams(window.location.search).get('preview');
  return VALID_PREVIEWS.includes(param) ? param : null;
}

function shouldShowPreviewControls() {
  if (SURPRISE_CONFIG.showPreviewControls === true) return true;
  if (import.meta.env.DEV) return true;
  if (typeof window !== 'undefined') {
    return new URLSearchParams(window.location.search).get('debug') === '1';
  }
  return false;
}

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

function secondsToCountdown(totalSeconds) {
  const clamped = Math.max(0, totalSeconds);
  return {
    isComplete: clamped === 0,
    days: Math.floor(clamped / 86400),
    hours: Math.floor((clamped % 86400) / 3600),
    minutes: Math.floor((clamped % 3600) / 60),
    seconds: clamped % 60,
  };
}

export default function App() {
  const previewStage = useMemo(() => getPreviewStage(), []);
  const showPreview = useMemo(() => shouldShowPreviewControls(), []);

  const [stage, setStage] = useState(() => {
    if (previewStage === 'end') return 'finale';
    if (previewStage) return previewStage;
    return Date.now() >= TARGET_MS ? 'notification' : 'countdown';
  });
  const [finaleStartAtEnd, setFinaleStartAtEnd] = useState(previewStage === 'end');
  const [finaleKey, setFinaleKey] = useState(0);

  const [countdown, setCountdown] = useState(() => getCountdownSnapshot(Date.now()));
  const [simulatedRemaining, setSimulatedRemaining] = useState(null);
  const [burstTrigger, setBurstTrigger] = useState(0);
  const [replayKey, setReplayKey] = useState(0);
  const [isTransitioningToGarden, setIsTransitioningToGarden] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  const midnightFiredRef = useRef(false);
  const soundEnabledRef = useRef(false);
  const simIntervalRef = useRef(null);
  const gardenTransitionRef = useRef(null);
  const notifSoundTimerRef = useRef(null);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  const stopSimulation = useCallback(() => {
    if (simIntervalRef.current !== null) {
      window.clearInterval(simIntervalRef.current);
      simIntervalRef.current = null;
    }
    setSimulatedRemaining(null);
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
      if (simIntervalRef.current !== null) {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
      }
      if (gardenTransitionRef.current !== null) {
        window.clearTimeout(gardenTransitionRef.current);
        gardenTransitionRef.current = null;
      }
      clearNotifSoundTimer();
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
      stopSimulation();
      clearGardenTransition();
      clearNotifSoundTimer();
      setStage('notification');
      if (forceReplay) {
        setReplayKey((k) => k + 1);
      }
      triggerMidnightCelebration(forceReplay);
    },
    [stopSimulation, clearGardenTransition, clearNotifSoundTimer, triggerMidnightCelebration]
  );

  // Live countdown loop (paused while simulatedRemaining is active)
  useEffect(() => {
    if (stage !== 'countdown' || simulatedRemaining !== null) return undefined;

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
  }, [stage, simulatedRemaining, triggerMidnightCelebration]);

  useEffect(() => {
    if (stage === 'notification' && !midnightFiredRef.current) {
      triggerMidnightCelebration(false);
    }
  }, [stage, triggerMidnightCelebration]);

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
    stopSimulation();
    clearGardenTransition();
    clearNotifSoundTimer();
    if (soundEnabledRef.current) {
      await unlockAudio();
    }
    setStage('letter');
  }, [stopSimulation, clearGardenTransition, clearNotifSoundTimer]);

  const handleStartYear = useCallback(async () => {
    stopSimulation();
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
  }, [stopSimulation, clearGardenTransition, clearNotifSoundTimer, prefersReducedMotion, stage]);

  const handleEnterFinale = useCallback(() => {
    stopSimulation();
    clearGardenTransition();
    clearNotifSoundTimer();
    setFinaleStartAtEnd(false);
    setFinaleKey((k) => k + 1);
    setStage('finale');
  }, [stopSimulation, clearGardenTransition, clearNotifSoundTimer]);

  const handleEnterEnd = useCallback(() => {
    stopSimulation();
    clearGardenTransition();
    clearNotifSoundTimer();
    setFinaleStartAtEnd(true);
    setFinaleKey((k) => k + 1);
    setStage('finale');
  }, [stopSimulation, clearGardenTransition, clearNotifSoundTimer]);

  const handleReplayNotification = useCallback(() => {
    enterNotification(true);
  }, [enterNotification]);

  const handlePreviewCountdown = useCallback(() => {
    stopSimulation();
    clearGardenTransition();
    setCountdown(getCountdownSnapshot(Date.now()));
    setStage('countdown');
  }, [stopSimulation, clearGardenTransition]);

  const handleTestThreeSeconds = useCallback(() => {
    stopSimulation();
    clearGardenTransition();
    setStage('countdown');
    setSimulatedRemaining(3);
    if (soundEnabledRef.current) playCountdownTick(true);

    let remaining = 3;
    simIntervalRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining > 0) {
        setSimulatedRemaining(remaining);
        if (soundEnabledRef.current) playCountdownTick(true);
      } else if (remaining === 0) {
        setSimulatedRemaining(0);
      } else {
        window.clearInterval(simIntervalRef.current);
        simIntervalRef.current = null;
        setSimulatedRemaining(null);
        setStage('notification');
        setReplayKey((k) => k + 1);
        triggerMidnightCelebration(true);
      }
    }, 1000);
  }, [stopSimulation, clearGardenTransition, triggerMidnightCelebration]);

  const showCelestial = stage === 'countdown' || stage === 'notification';
  const displayedCountdown =
    simulatedRemaining !== null ? secondsToCountdown(simulatedRemaining) : countdown;

  return (
    <div className={styles.appShell}>
      {/* Stages 1 & 2: dedicated living celestial twilight sky (strictly separate from LetterScene!) */}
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
          countdown={displayedCountdown}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
        />
      )}

      {stage === 'notification' && (
        <NotificationStage key={replayKey} onOpen={handleOpenSurprise} />
      )}

      {/* Stage 3: dedicated warm candlelit stationery desk + interactive wax-seal envelope */}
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
          startAtEnd={finaleStartAtEnd}
          prefersReducedMotion={prefersReducedMotion}
        />
      )}

      {/* Soft amber-plum dissolve veil bridging Stage 3 -> Stage 4 */}
      <div
        className={`${styles.duskVeil} ${isTransitioningToGarden ? styles.duskVeilVisible : ''}`}
        aria-hidden="true"
      />

      {showPreview && (
        <PreviewBar
          currentStage={stage === 'finale' && finaleStartAtEnd ? 'end' : stage}
          isSimulating={simulatedRemaining !== null}
          onSelectCountdown={handlePreviewCountdown}
          onTestThreeSeconds={handleTestThreeSeconds}
          onSelectNotification={() => enterNotification(true)}
          onSelectLetter={handleOpenSurprise}
          onSelectGarden={handleStartYear}
          onSelectFinale={handleEnterFinale}
          onSelectEnd={handleEnterEnd}
        />
      )}
    </div>
  );
}
