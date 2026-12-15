import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { LiquidWaveCanvas } from './LiquidWaveCanvas';
import { DEFAULT_THEME_ID, resolveButtonTheme } from '../../config/buttonThemes';
import './LiquidGlassButton.css';

const PRESS_SPRING = { type: 'spring', stiffness: 520, damping: 28, mass: 0.7 };
const RELEASE_SPRING = { type: 'spring', stiffness: 400, damping: 20 };
const SHEEN_EASE = [0.22, 1, 0.36, 1];

export const LiquidGlassButton = forwardRef(function LiquidGlassButton(
  {
    label,
    children,
    type = 'button',
    size = 'sm',
    variant = 'pill', // 'pill' | 'circle'
    tone = 'glass', // 'glass' | 'solid' (solid only applies when shader=false)
    shader = true,
    theme = DEFAULT_THEME_ID,
    customColor,
    customStops,
    forcedState,
    showDivider = true,
    icon,
    endIcon,
    fullWidth = false,
    onClick,
    onRendererDetected,
    onPhaseChange,
    disabled = false,
    className = '',
    title,
    ariaLabel,
  },
  ref
) {
  const themeConfig = resolveButtonTheme(theme, customColor, customStops);

  const buttonRef = useRef(null);
  const pointerDownRef = useRef(false);
  const rippleIdRef = useRef(0);
  const timersRef = useRef(new Set());
  const mousePosRef = useRef({ x: 0.5, y: 0.5, active: false });
  const prefersReducedMotion = Boolean(useReducedMotion());

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [focused, setFocused] = useState(false);
  const [replayingHover, setReplayingHover] = useState(false);
  const [replayingPress, setReplayingPress] = useState(false);

  const [sheenCycle, setSheenCycle] = useState(0);
  const [arrowCycle, setArrowCycle] = useState(0);

  const [clickTrigger, setClickTrigger] = useState(null);
  const [ripples, setRipples] = useState([]);

  const scheduleTimer = useCallback((fn, delayMs) => {
    const id = window.setTimeout(() => {
      timersRef.current.delete(id);
      fn();
    }, delayMs);
    timersRef.current.add(id);
    return id;
  }, []);

  const clearScheduledTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current.clear();
  }, []);

  useEffect(() => {
    return () => clearScheduledTimers();
  }, [clearScheduledTimers]);

  const triggerHoverVisuals = useCallback(() => {
    if (prefersReducedMotion) return;
    setSheenCycle((c) => c + 1);
    setArrowCycle((c) => c + 1);
  }, [prefersReducedMotion]);

  const spawnRipple = useCallback(
    (clientX, clientY) => {
      const button = buttonRef.current;
      if (!button) return;

      const rect = button.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const hasClientPoint =
        typeof clientX === 'number' &&
        typeof clientY === 'number' &&
        (clientX !== 0 || clientY !== 0);

      const localX = hasClientPoint ? clientX - rect.left : rect.width * 0.5;
      const localY = hasClientPoint ? clientY - rect.top : rect.height * 0.5;

      const maxDx = Math.max(localX, rect.width - localX);
      const maxDy = Math.max(localY, rect.height - localY);
      const diameter = Math.hypot(maxDx, maxDy) * 2.15;

      const nextId = ++rippleIdRef.current;
      const normX = Math.min(1, Math.max(0, localX / rect.width));
      const normY = Math.min(1, Math.max(0, localY / rect.height));

      setClickTrigger({ x: normX, y: normY, id: nextId });
      setRipples((prev) => [...prev.slice(-4), { id: nextId, x: localX, y: localY, diameter }]);

      scheduleTimer(() => {
        setRipples((prev) => prev.filter((item) => item.id !== nextId));
      }, 950);
    },
    [scheduleTimer]
  );

  const triggerReplaySequence = useCallback(() => {
    const button = buttonRef.current;
    if (!button || disabled) return;
    clearScheduledTimers();

    const rect = button.getBoundingClientRect();
    const clickX = rect.left + rect.width * 0.48;
    const clickY = rect.top + rect.height * 0.52;

    onPhaseChange?.('entry');
    setReplayingHover(true);
    triggerHoverVisuals();

    scheduleTimer(() => {
      onPhaseChange?.('impact');
      spawnRipple(clickX, clickY);
      setReplayingPress(true);
    }, 260);

    scheduleTimer(() => {
      onPhaseChange?.('press');
    }, 420);

    scheduleTimer(() => {
      onPhaseChange?.('release');
      setReplayingPress(false);
    }, 760);

    scheduleTimer(() => {
      setReplayingHover(false);
      onPhaseChange?.('idle');
    }, 1280);
  }, [clearScheduledTimers, disabled, onPhaseChange, scheduleTimer, spawnRipple, triggerHoverVisuals]);

  useImperativeHandle(
    ref,
    () => ({
      replayClickSequence: triggerReplaySequence,
    }),
    [triggerReplaySequence]
  );

  const isActive = forcedState ? forcedState === 'active' || pressed : pressed || replayingPress;
  const isHoverVisual = forcedState
    ? forcedState === 'hover'
    : (hovered || replayingHover) && !isActive && !disabled;
  const isFocusVisual = forcedState ? forcedState === 'focus' : focused && !isActive;

  const visualState = isActive
    ? 'active'
    : isFocusVisual
      ? 'focus'
      : isHoverVisual
        ? 'hover'
        : 'default';

  const handlePointerEnter = (event) => {
    if (disabled || forcedState || event.pointerType === 'touch') return;
    setHovered(true);
    triggerHoverVisuals();
  };

  const handlePointerMove = (event) => {
    if (disabled || event.pointerType === 'touch') return;
    const button = buttonRef.current;
    if (!button) return;
    const rect = button.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const nx = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height));
    mousePosRef.current = { x: nx, y: ny, active: true };

    button.style.setProperty('--bu-mx', `${(nx * 100).toFixed(1)}%`);
    button.style.setProperty('--bu-my', `${(ny * 100).toFixed(1)}%`);
    button.style.setProperty('--bu-m-alpha', prefersReducedMotion ? '0.35' : '1');
  };

  const handlePointerLeave = () => {
    setHovered(false);
    setPressed(false);
    pointerDownRef.current = false;
    mousePosRef.current = { ...mousePosRef.current, active: false };
    buttonRef.current?.style.setProperty('--bu-m-alpha', '0');
  };

  const handlePointerDown = (event) => {
    if (disabled) return;
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') {
      return;
    }
    pointerDownRef.current = true;
    setFocused(false);
    setPressed(true);
    spawnRipple(event.clientX, event.clientY);
    onPhaseChange?.('impact');
  };

  const handlePointerUp = () => {
    const wasDown = pointerDownRef.current || pressed;
    pointerDownRef.current = false;
    setPressed(false);
    if (wasDown) {
      onPhaseChange?.('release');
      scheduleTimer(() => onPhaseChange?.('idle'), 420);
    }
  };

  const handlePointerCancel = () => {
    pointerDownRef.current = false;
    setPressed(false);
    onPhaseChange?.('idle');
  };

  const handleFocus = (event) => {
    if (forcedState || pointerDownRef.current) return;
    const matchesFocusVisible =
      typeof event.currentTarget.matches === 'function' &&
      event.currentTarget.matches(':focus-visible');
    if (matchesFocusVisible) {
      setFocused(true);
    }
  };

  const handleBlur = () => {
    setFocused(false);
  };

  const handleKeyDown = (event) => {
    if (disabled || event.repeat) return;
    if (event.key === 'Enter' || event.key === ' ') {
      setPressed(true);
      spawnRipple();
      onPhaseChange?.('impact');
    }
  };

  const handleKeyUp = (event) => {
    if (disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      setPressed(false);
      onPhaseChange?.('release');
      scheduleTimer(() => onPhaseChange?.('idle'), 420);
    }
  };

  const handleClick = (event) => {
    if (disabled) return;
    onClick?.(event);
  };

  const motionAnimate = isActive
    ? {
        y: prefersReducedMotion ? 0.5 : 1,
        scale: prefersReducedMotion ? 0.99 : 0.97,
      }
    : {
        y: 0,
        scale: 1,
      };

  const motionTransition = isActive ? PRESS_SPRING : RELEASE_SPRING;

  const isCircle = variant === 'circle';
  const showEndSlot = !isCircle && (endIcon !== undefined || showDivider);

  return (
    <div
      className={`bu-outer-container ${fullWidth ? 'bu-outer-container--full' : ''} ${className}`}
    >
      <motion.button
        ref={buttonRef}
        type={type}
        disabled={disabled}
        title={title}
        aria-label={ariaLabel || (typeof label === 'string' ? label : undefined)}
        data-visual={visualState}
        data-theme={themeConfig.id}
        data-tone={tone}
        className={`bu-motion-button bu-size-${size} ${
          isCircle ? 'bu-variant-circle' : ''
        } ${fullWidth ? 'bu-motion-button--full' : ''}`}
        style={themeConfig.cssVars}
        animate={motionAnimate}
        transition={motionTransition}
        onPointerEnter={handlePointerEnter}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        onKeyUp={handleKeyUp}
        onClick={handleClick}
      >
        {/* Layer 0: Outer Floor Glow & Crystal Offset Focus Ring */}
        <span className="bu-layer-floor-glow" aria-hidden="true" />
        <span className="bu-focus-offset-ring" aria-hidden="true" />

        {/* Layer 1: Outer Expanding Click Ripples */}
        <span className="bu-layer-outer-ripples" aria-hidden="true">
          <AnimatePresence>
            {ripples.map((ripple) =>
              [0, 0.06, 0.12].map((delay, idx) => (
                <motion.span
                  key={`outer-${ripple.id}-${idx}`}
                  className="bu-outer-ripple-ring"
                  style={{
                    left: ripple.x,
                    top: ripple.y,
                    width: ripple.diameter,
                    height: ripple.diameter,
                  }}
                  initial={{
                    x: '-50%',
                    y: '-50%',
                    scale: 0.12,
                    opacity: prefersReducedMotion ? 0.3 : 0.54 - idx * 0.12,
                  }}
                  animate={{
                    x: '-50%',
                    y: '-50%',
                    scale: 1.48 - idx * 0.12,
                    opacity: 0,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{
                    duration: prefersReducedMotion ? 0.35 : 0.76,
                    delay,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                />
              ))
            )}
          </AnimatePresence>
        </span>

        {/* Layer 2: Clipped Glass Body */}
        <span className="bu-layer-glass-clip" aria-hidden="true">
          {shader ? (
            <LiquidWaveCanvas
              isHovered={isHoverVisual}
              isActive={isActive}
              isFocused={isFocusVisual}
              colors={themeConfig.shader}
              mousePosRef={mousePosRef}
              clickTrigger={clickTrigger}
              prefersReducedMotion={prefersReducedMotion}
              onRendererDetected={onRendererDetected}
            />
          ) : (
            <span className="bu-css-liquid-bg" />
          )}

          <span className="bu-glass-optics-overlay">
            <span className="bu-glass-rim-border" />
            <span className="bu-border-cursor-glow" />
            <span className="bu-glass-inner-bevel" />
            <span className="bu-top-curved-reflection" />

            {sheenCycle > 0 && (
              <motion.span
                key={`sheen-${sheenCycle}`}
                className="bu-diagonal-sheen-sweep"
                initial={{ x: '-115%', opacity: 0 }}
                animate={{ x: '215%', opacity: [0, 1, 1, 0] }}
                transition={{
                  duration: 0.65,
                  ease: SHEEN_EASE,
                  times: [0, 0.18, 0.78, 1],
                }}
              />
            )}

            <span className="bu-pointer-glint" />
            <span className="bu-bottom-caustic-flare bu-bottom-caustic-flare--left" />
            <span className="bu-bottom-caustic-flare bu-bottom-caustic-flare--right" />
            <span className="bu-pressed-vignette" />
          </span>

          <span className="bu-layer-inner-ripples">
            <AnimatePresence>
              {ripples.map((ripple) =>
                [0, 0.06, 0.12].map((delay, idx) => (
                  <motion.span
                    key={`inner-${ripple.id}-${idx}`}
                    className={`bu-inner-ripple-ring ${
                      idx === 0
                        ? 'bu-inner-ripple-ring--core'
                        : idx === 1
                          ? 'bu-inner-ripple-ring--bright'
                          : ''
                    }`}
                    style={{
                      left: ripple.x,
                      top: ripple.y,
                      width: ripple.diameter,
                      height: ripple.diameter,
                    }}
                    initial={{
                      x: '-50%',
                      y: '-50%',
                      scale: 0.06,
                      opacity: prefersReducedMotion ? 0.44 : 0.76 - idx * 0.15,
                    }}
                    animate={{
                      x: '-50%',
                      y: '-50%',
                      scale: 1.15 - idx * 0.09,
                      opacity: 0,
                    }}
                    exit={{ opacity: 0 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.32 : 0.68,
                      delay,
                      ease: [0.16, 1, 0.3, 1],
                    }}
                  />
                ))
              )}
            </AnimatePresence>
          </span>
        </span>

        {/* Layer 3: Foreground Content */}
        <span className="bu-layer-foreground">
          {isCircle ? (
            children || icon
          ) : (
            <>
              {icon && <span className="bu-leading-icon">{icon}</span>}
              {children || <span className="bu-label-text">{label}</span>}
              {showDivider && <span className="bu-vertical-divider" aria-hidden="true" />}
              {showEndSlot && (
                <span className="bu-arrow-slot" aria-hidden="true">
                  <AnimatePresence initial={false}>
                    <motion.span
                      key={`arrow-${arrowCycle}`}
                      className="bu-arrow-glide-item"
                      initial={arrowCycle === 0 ? false : { y: '-115%', opacity: 0 }}
                      animate={{ y: isActive ? '12%' : '0%', opacity: 1 }}
                      exit={{ y: '115%', opacity: 0 }}
                      transition={{
                        duration: isActive ? 0.14 : 0.38,
                        ease: SHEEN_EASE,
                      }}
                    >
                      {endIcon || (
                        <svg
                          className="bu-arrow-svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M5 12H19M19 12L12 5M19 12L12 19"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      )}
                    </motion.span>
                  </AnimatePresence>
                </span>
              )}
            </>
          )}
        </span>
      </motion.button>
    </div>
  );
});

export default LiquidGlassButton;
