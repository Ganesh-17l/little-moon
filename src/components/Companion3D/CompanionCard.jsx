import React, { useState } from 'react';
import { Sparkles, Send, RefreshCw, Heart } from 'lucide-react';
import CompanionScene from './CompanionScene';
import { useCompanion } from '../../context/CompanionContext';
import { useAuth } from '../../context/AuthContext';
import { getRandomBrotherGreeting, streamBrotherCompanion } from '../../utils/aiService';
import { chatRepository } from '../../utils/chatRepository';
import LiquidGlassButton from '../LiquidGlassButton/LiquidGlassButton';
import styles from './CompanionCard.module.css';

const QUICK_PROMPTS = [
  'Hey brother!',
  'I feel tired today',
  'Tell me something cute',
  'Need some encouragement',
];

const CompanionCard = ({ sisterName = 'Little Sis' }) => {
  const { user } = useAuth();
  const userId = user?.id || 'default_sister';

  const {
    expression,
    animation,
    aiState,
    speechBubbleText,
    setSpeechBubbleText,
    isGenerating,
    personality,
    onUserSendMessage,
    onAIStreamStart,
    onAIStreamChunk,
    onAIComplete,
    onAIFailure,
    setExpression,
    setAnimation,
  } = useCompanion();

  const [inputMessage, setInputMessage] = useState('');

  // Toggle/Shuffle cute brotherly message
  const handleShuffleMessage = () => {
    if (isGenerating) return;
    const greeting = getRandomBrotherGreeting(personality.sisterNickname || sisterName);
    setSpeechBubbleText(greeting.text);
    setExpression(greeting.expression, 4000);
    setAnimation(greeting.animation, 3500);
  };

  const handleSendMessage = async (textToSend) => {
    const message = (textToSend || inputMessage).trim();
    if (!message || isGenerating) return;

    setInputMessage('');
    onUserSendMessage(message);

    // Persist in repository
    let activeConvId = chatRepository.getActiveConversationId(userId);
    if (!activeConvId) {
      const newConv = chatRepository.createConversation(userId, 'Chat with Brother');
      activeConvId = newConv.id;
    }

    chatRepository.addMessage(userId, activeConvId, {
      role: 'user',
      text: message,
      status: 'sent',
    });

    const history = (chatRepository.getConversation(userId, activeConvId)?.messages || []).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onAIStreamStart();

    try {
      const result = await streamBrotherCompanion({
        userMessage: message,
        history,
        personality,
        onChunk: (chunk) => {
          onAIStreamChunk(chunk);
        },
      });

      chatRepository.addMessage(userId, activeConvId, {
        role: 'assistant',
        text: result.text,
        expression: result.expression,
        animation: result.animation,
        status: 'sent',
      });

      onAIComplete(result.text, result.expression, result.animation);
    } catch (err) {
      console.error('Companion card chat error:', err);
      const fallback = 'Always got your back, little sis! Never forget that. 🤍';
      onAIFailure(fallback);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className={styles.companionContainer}>
      {/* Top Banner */}
      <div className={styles.topStatus}>
        <div className={styles.statusBadge}>
          <span className={styles.statusDot} />
          <span>Brother Companion Active</span>
        </div>
        <div className={styles.topActionGroup}>
          <LiquidGlassButton
            size="xs"
            shader={false}
            label="Toggle Note"
            showDivider={false}
            icon={<RefreshCw size={12} />}
            onClick={handleShuffleMessage}
            disabled={isGenerating}
            title="Toggle brother note"
            ariaLabel="Toggle brother note"
          />
        </div>
      </div>

      {/* 3D Character Viewport */}
      <div className={styles.viewportWrapper}>
        <CompanionScene
          expression={expression}
          animation={animation}
          aiState={aiState}
          height="280px"
          interactive={true}
          onModelClick={handleShuffleMessage}
        />

        {/* Floating Speech Bubble */}
        <div className={styles.speechBubble} role="status" aria-live="polite">
          <div className={styles.speechHeader}>
            <Heart size={13} color="#FFFFFF" fill="#FFFFFF" />
            <span className={styles.senderTag}>Big Brother AI</span>
            {isGenerating && <span className={styles.liveIndicator}>speaking…</span>}
          </div>
          <p className={styles.speechText}>{speechBubbleText}</p>
        </div>
      </div>

      {/* Quick Prompt Pills */}
      <div className={styles.quickPrompts}>
        {QUICK_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            className={styles.promptPill}
            onClick={() => handleSendMessage(prompt)}
            disabled={isGenerating}
          >
            <span>{prompt}</span>
          </button>
        ))}
      </div>

      {/* Quick Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendMessage();
        }}
        className={styles.inputArea}
      >
        <div className={styles.inputBox}>
          <input
            type="text"
            className={styles.chatInput}
            placeholder={`Say anything to Big Brother, ${sisterName}…`}
            value={inputMessage}
            onChange={(e) => setInputMessage(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isGenerating}
          />
          <LiquidGlassButton
            type="submit"
            variant="circle"
            size="xs"
            shader={false}
            tone={inputMessage.trim() && !isGenerating ? 'solid' : 'glass'}
            disabled={!inputMessage.trim() || isGenerating}
            ariaLabel="Send message"
          >
            {isGenerating ? <Sparkles size={15} /> : <Send size={15} />}
          </LiquidGlassButton>
        </div>
      </form>
    </div>
  );
};

export default CompanionCard;
