import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from './AuthContext';

const CompanionContext = createContext();

const DEFAULT_PERSONALITY = {
  brotherName: 'Big Brother',
  sisterNickname: 'Little Sis',
  tone: 'caring', // 'caring' | 'playful' | 'wise' | 'protective'
  customInstructions: '',
  historyLimit: 12,
};

const PERSONALITY_STORAGE_KEY = 'little_moon_companion_personality_v1';

export const CompanionProvider = ({ children }) => {
  const { profile, user } = useAuth();

  // 1. Companion 3D Visual & Emotion State
  const [expression, setExpressionState] = useState('happy');
  const [animation, setAnimationState] = useState('greeting');
  const [aiState, setAiState] = useState('idle'); // 'idle' | 'thinking' | 'streaming' | 'completed' | 'error' | 'cancelled'
  const [isGenerating, setIsGenerating] = useState(false);
  const [streamingText, setStreamingText] = useState('');
  const [speechBubbleText, setSpeechBubbleText] = useState(
    'Your app is caring like your brother. Always here for you, little sis! 🤍'
  );

  // Transition timeout refs to avoid rapid flickering
  const expressionTimeoutRef = useRef(null);
  const animationTimeoutRef = useRef(null);
  const aiStateTimeoutRef = useRef(null);

  // 2. Personality Configuration
  const [personality, setPersonality] = useState(() => {
    try {
      const saved = localStorage.getItem(PERSONALITY_STORAGE_KEY);
      if (saved) return { ...DEFAULT_PERSONALITY, ...JSON.parse(saved) };
    } catch (e) {
      console.warn('Failed to load companion personality:', e);
    }
    return DEFAULT_PERSONALITY;
  });

  // Sync sister nickname if user has a display name
  useEffect(() => {
    const displayName = profile?.display_name || user?.email?.split('@')[0];
    if (displayName && personality.sisterNickname === 'Little Sis') {
      setPersonality((prev) => ({ ...prev, sisterNickname: displayName }));
    }
  }, [profile, user]);

  // Persist personality
  const updatePersonality = useCallback((updates) => {
    setPersonality((prev) => {
      const next = { ...prev, ...updates };
      try {
        localStorage.setItem(PERSONALITY_STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.warn('Failed to persist companion personality:', e);
      }
      return next;
    });
  }, []);

  const resetPersonality = useCallback(() => {
    setPersonality(DEFAULT_PERSONALITY);
    try {
      localStorage.removeItem(PERSONALITY_STORAGE_KEY);
    } catch (e) {
      console.warn('Failed to reset companion personality:', e);
    }
  }, []);

  // 3. Smooth Expression Setter
  const setExpression = useCallback((newExpr, durationMs = null) => {
    if (expressionTimeoutRef.current) {
      clearTimeout(expressionTimeoutRef.current);
      expressionTimeoutRef.current = null;
    }
    setExpressionState(newExpr);

    if (durationMs && durationMs > 0) {
      expressionTimeoutRef.current = setTimeout(() => {
        setExpressionState('neutral');
      }, durationMs);
    }
  }, []);

  // 4. Smooth Animation Setter
  const setAnimation = useCallback((newAnim, durationMs = null) => {
    if (animationTimeoutRef.current) {
      clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = null;
    }
    setAnimationState(newAnim);

    if (durationMs && durationMs > 0) {
      animationTimeoutRef.current = setTimeout(() => {
        setAnimationState('floatIdle');
      }, durationMs);
    }
  }, []);

  // 5. Reactive Companion Lifecycle Events
  const onUserSendMessage = useCallback((text) => {
    if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    setIsGenerating(true);
    setAiState('thinking');
    setStreamingText('');
    setExpressionState('curious');
    setAnimationState('hover');
    setSpeechBubbleText('Thinking of the best brotherly advice…');
  }, []);

  const onAIStreamStart = useCallback(() => {
    if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    setIsGenerating(true);
    setAiState('thinking');
    setExpressionState('curious');
    setAnimationState('hover');
  }, []);

  const onAIStreamChunk = useCallback((fullAccumulatedText) => {
    setAiState('streaming');
    setStreamingText(fullAccumulatedText);
    setSpeechBubbleText(fullAccumulatedText);
  }, []);

  const onAIComplete = useCallback((finalText, targetExpr = 'happy', targetAnim = 'floatIdle') => {
    if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    setIsGenerating(false);
    setAiState('completed');
    setStreamingText('');
    setSpeechBubbleText(finalText);

    // Settle into target expression with pleasant settle timing
    setExpressionState(targetExpr || 'happy');
    setAnimationState(targetAnim || 'floatIdle');

    // Return aiState to idle after brief completion animation (1.8s)
    aiStateTimeoutRef.current = setTimeout(() => {
      setAiState('idle');
    }, 1800);

    // Return to gentle floatIdle after 4.5 seconds if an expressive clip was played
    if (['greeting', 'excitedBounce', 'tiltRight', 'tiltLeft'].includes(targetAnim)) {
      if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
      animationTimeoutRef.current = setTimeout(() => {
        setAnimationState('floatIdle');
      }, 4500);
    }
  }, []);

  const onAIFailure = useCallback((errorMsg) => {
    if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    setIsGenerating(false);
    setAiState('error');
    setStreamingText('');
    setExpressionState('content');
    setAnimationState('tiltLeft');
    setSpeechBubbleText(errorMsg || "I'm right here with you, always got your back.");

    aiStateTimeoutRef.current = setTimeout(() => {
      setAiState('idle');
      setAnimationState('floatIdle');
    }, 2800);
  }, []);

  const onAICancel = useCallback(() => {
    if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
    setIsGenerating(false);
    setAiState('cancelled');
    setStreamingText('');
    setExpressionState('neutral');
    setAnimationState('floatIdle');
    setSpeechBubbleText('Generation paused. Ready whenever you are!');

    aiStateTimeoutRef.current = setTimeout(() => {
      setAiState('idle');
    }, 1200);
  }, []);

  const triggerGreeting = useCallback(() => {
    setExpressionState('happy');
    setAnimationState('greeting');
    setSpeechBubbleText("Hey there! Your big brother is always watching over you 🤍");

    if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
    animationTimeoutRef.current = setTimeout(() => {
      setAnimationState('floatIdle');
    }, 3800);
  }, []);

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (expressionTimeoutRef.current) clearTimeout(expressionTimeoutRef.current);
      if (animationTimeoutRef.current) clearTimeout(animationTimeoutRef.current);
      if (aiStateTimeoutRef.current) clearTimeout(aiStateTimeoutRef.current);
    };
  }, []);

  const value = {
    // 3D Presentation
    expression,
    animation,
    aiState,
    setExpression,
    setAnimation,
    // Interaction State
    isGenerating,
    streamingText,
    speechBubbleText,
    setSpeechBubbleText,
    // Companion Action Hooks
    onUserSendMessage,
    onAIStreamStart,
    onAIStreamChunk,
    onAIComplete,
    onAIFailure,
    onAICancel,
    triggerGreeting,
    // Personality Configuration
    personality,
    updatePersonality,
    resetPersonality,
  };

  return <CompanionContext.Provider value={value}>{children}</CompanionContext.Provider>;
};

export const useCompanion = () => {
  const context = useContext(CompanionContext);
  if (!context) {
    throw new Error('useCompanion must be used within a CompanionProvider');
  }
  return context;
};
export default CompanionContext;
