import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Square,
  Sparkles,
  Plus,
  ArrowDown,
  MoreHorizontal,
  Sliders,
  RotateCcw,
  LogOut,
  ChevronLeft,
  Mic,
  MicOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useCompanion } from '../../context/CompanionContext';
import { streamBrotherCompanion } from '../../utils/aiService';
import { chatRepository } from '../../utils/chatRepository';
import MessageBubble from './MessageBubble';
import ConversationDrawer from './ConversationDrawer';
import CompanionScene from '../Companion3D/CompanionScene';
import LiquidGlassButton from '../LiquidGlassButton/LiquidGlassButton';
import styles from './ChatView.module.css';

const SUGGESTED_PROMPTS = [
  'Hey brother, I had a tough day…',
  'Can you give me some brotherly encouragement?',
  'What should I do when I feel overwhelmed?',
  'Tell me a funny brotherly memory or joke!',
];

export default function ChatView() {
  const navigate = useNavigate();
  const { user, profile, signOut, authEnabled } = useAuth();
  const userId = user?.id || 'default_sister';

  const {
    isGenerating,
    aiState,
    personality,
    expression,
    animation,
    onUserSendMessage,
    onAIStreamStart,
    onAIStreamChunk,
    onAIComplete,
    onAIFailure,
    onAICancel,
  } = useCompanion();

  const displayName =
    profile?.display_name || user?.email?.split('@')[0] || personality?.sisterNickname || 'Little Sis';

  // Dynamic 3D Companion Live States
  const [liveExpression, setLiveExpression] = useState(expression || 'neutral');
  const [liveAnimation, setLiveAnimation] = useState(animation || 'floatIdle');

  // State
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [currentConv, setCurrentConv] = useState(null);
  const [inputMessage, setInputMessage] = useState('');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [streamingMessageId, setStreamingMessageId] = useState(null);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [showScrollBottomBtn, setShowScrollBottomBtn] = useState(false);
  const [isListening, setIsListening] = useState(false);

  // Two-state UI: 'welcome' vs 'chat'
  const [isChatSheetOpen, setIsChatSheetOpen] = useState(false);

  // Refs
  const abortControllerRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);
  const menuRef = useRef(null);
  const lastSubmittedTextRef = useRef('');

  // Close overflow menu on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
    };
    if (isMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isMenuOpen]);

  // Auto-scroll helper
  const scrollToBottom = useCallback((behavior = 'smooth', force = false) => {
    if (force || isNearBottom) {
      messagesEndRef.current?.scrollIntoView({ behavior, block: 'end' });
    }
  }, [isNearBottom]);

  // Scroll listener
  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    const distanceFromBottom = scrollHeight - (scrollTop + clientHeight);
    const nearBottom = distanceFromBottom < 90;
    setIsNearBottom(nearBottom);
    setShowScrollBottomBtn(!nearBottom && scrollHeight > clientHeight + 100);
  }, []);

  // 1. Initial Load of Conversations
  useEffect(() => {
    const list = chatRepository.getConversations(userId);
    let activeId = chatRepository.getActiveConversationId(userId);

    if (list.length === 0) {
      const initial = chatRepository.createConversation(userId, 'Chat with Big Brother');
      setConversations([initial]);
      setActiveConvId(initial.id);
      setCurrentConv(initial);
    } else {
      setConversations(list);
      if (!activeId || !list.some((c) => c.id === activeId)) {
        activeId = list[0].id;
        chatRepository.setActiveConversationId(userId, activeId);
      }
      setActiveConvId(activeId);
      const matched = list.find((c) => c.id === activeId) || list[0];
      setCurrentConv(matched);
      // If active conversation already has messages, automatically open chat sheet
      if (matched?.messages?.length > 0) {
        setIsChatSheetOpen(true);
      }
    }
  }, [userId]);

  // Scroll to bottom when conversation or sheet opens
  useEffect(() => {
    if (isChatSheetOpen) {
      setTimeout(() => scrollToBottom('auto', true), 100);
    }
  }, [activeConvId, isChatSheetOpen, scrollToBottom]);

  // 2. Select Conversation
  const handleSelectConversation = (convId) => {
    if (convId === activeConvId) return;
    if (isGenerating) handleStopGeneration();

    chatRepository.setActiveConversationId(userId, convId);
    setActiveConvId(convId);
    const conv = chatRepository.getConversation(userId, convId);
    setCurrentConv(conv);
    setIsNearBottom(true);
    setShowScrollBottomBtn(false);
    if (conv?.messages?.length > 0) {
      setIsChatSheetOpen(true);
    }
  };

  // 3. New Conversation (Resets to welcome state)
  const handleNewConversation = () => {
    if (isGenerating) handleStopGeneration();
    const newConv = chatRepository.createConversation(userId, 'New Chat with Big Brother');
    const updatedList = chatRepository.getConversations(userId);
    setConversations(updatedList);
    setActiveConvId(newConv.id);
    setCurrentConv(newConv);
    setIsNearBottom(true);
    setShowScrollBottomBtn(false);
    setIsMenuOpen(false);
    setIsChatSheetOpen(false);
  };

  // 4. Rename Conversation
  const handleRenameConversation = (convId, newTitle) => {
    chatRepository.renameConversation(userId, convId, newTitle);
    const updatedList = chatRepository.getConversations(userId);
    setConversations(updatedList);
    if (convId === activeConvId) {
      setCurrentConv((prev) => (prev ? { ...prev, title: newTitle } : prev));
    }
  };

  // 5. Delete Conversation
  const handleDeleteConversation = (convId) => {
    const updatedList = chatRepository.deleteConversation(userId, convId);
    setConversations(updatedList);
    const nextActiveId = chatRepository.getActiveConversationId(userId);
    setActiveConvId(nextActiveId);
    const nextConv = chatRepository.getConversation(userId, nextActiveId);
    setCurrentConv(nextConv);
    if (!nextConv || nextConv.messages.length === 0) {
      setIsChatSheetOpen(false);
    }
  };

  // 6. Stop Generation
  const handleStopGeneration = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStreamingMessageId(null);
    onAICancel();
    setLiveAnimation('floatIdle');
    setLiveExpression('neutral');
  };

  // 7. Interactive Tap on 3D Companion
  const handleMascotTap = () => {
    const playfulAnims = ['excitedBounce', 'greeting', 'tiltLeft', 'tiltRight'];
    const playfulExprs = ['love', 'happy', 'laugh', 'curious'];
    const nextAnim = playfulAnims[Math.floor(Math.random() * playfulAnims.length)];
    const nextExpr = playfulExprs[Math.floor(Math.random() * playfulExprs.length)];
    setLiveAnimation(nextAnim);
    setLiveExpression(nextExpr);
    setTimeout(() => {
      setLiveAnimation('floatIdle');
      setLiveExpression('neutral');
    }, 3200);
  };

  // 8. Send Message Flow with Real-time 3D Animation & Sentiment Response
  const handleSendMessage = async (textToSend) => {
    const message = (textToSend || inputMessage).trim();
    if (!message || isGenerating || !activeConvId) return;

    // Trigger wave rise transition to chat view
    setIsChatSheetOpen(true);

    lastSubmittedTextRef.current = message;
    setInputMessage('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    // Dynamic 3D Companion Reaction to Sent Message
    const lowerMsg = message.toLowerCase();
    if (
      lowerMsg.includes('love') ||
      lowerMsg.includes('heart') ||
      lowerMsg.includes('cute') ||
      lowerMsg.includes('miss you') ||
      lowerMsg.includes('hug')
    ) {
      setLiveExpression('love');
      setLiveAnimation('excitedBounce');
    } else if (
      lowerMsg.includes('joke') ||
      lowerMsg.includes('haha') ||
      lowerMsg.includes('funny') ||
      lowerMsg.includes('laugh')
    ) {
      setLiveExpression('laugh');
      setLiveAnimation('greeting');
    } else if (
      lowerMsg.includes('sad') ||
      lowerMsg.includes('bad') ||
      lowerMsg.includes('tired') ||
      lowerMsg.includes('help') ||
      lowerMsg.includes('stress') ||
      lowerMsg.includes('crying') ||
      lowerMsg.includes('tough')
    ) {
      setLiveExpression('content');
      setLiveAnimation('tiltLeft');
    } else if (
      lowerMsg.includes('?') ||
      lowerMsg.includes('why') ||
      lowerMsg.includes('what') ||
      lowerMsg.includes('how')
    ) {
      setLiveExpression('curious');
      setLiveAnimation('tiltRight');
    } else {
      setLiveAnimation('greeting');
    }

    onUserSendMessage(message);

    // Add user message to conversation
    const userMsgObj = {
      role: 'user',
      text: message,
      status: 'sent',
    };
    const updatedAfterUser = chatRepository.addMessage(userId, activeConvId, userMsgObj);
    setCurrentConv(updatedAfterUser);
    setConversations(chatRepository.getConversations(userId));
    setTimeout(() => scrollToBottom('smooth', true), 40);

    // Add placeholder assistant message for compact thinking indicator
    const tempAssistantId = `msg_stream_${Date.now()}`;
    const assistantPlaceholder = {
      id: tempAssistantId,
      role: 'assistant',
      text: '',
      status: 'streaming',
    };
    const updatedAfterPlaceholder = chatRepository.addMessage(
      userId,
      activeConvId,
      assistantPlaceholder
    );
    setCurrentConv(updatedAfterPlaceholder);
    setStreamingMessageId(tempAssistantId);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    const historySlice = (updatedAfterUser?.messages || []).slice(0, -1).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    onAIStreamStart();
    let accumulatedText = '';

    try {
      const result = await streamBrotherCompanion({
        userMessage: message,
        history: historySlice,
        personality,
        signal: controller.signal,
        onChunk: (chunk) => {
          accumulatedText = chunk;
          onAIStreamChunk(chunk);

          setCurrentConv((prev) => {
            if (!prev) return prev;
            const msgs = [...prev.messages];
            const targetIdx = msgs.findIndex((m) => m.id === tempAssistantId);
            if (targetIdx !== -1) {
              msgs[targetIdx] = {
                ...msgs[targetIdx],
                text: chunk,
              };
            }
            return { ...prev, messages: msgs };
          });
          scrollToBottom('smooth', false);
        },
      });

      const lowerResult = (result.text || '').toLowerCase();
      let targetExpr = result.expression || 'neutral';
      let targetAnim = result.animation || 'completed';

      if (
        lowerResult.includes('❤') ||
        lowerResult.includes('love') ||
        lowerResult.includes('always got your back') ||
        lowerResult.includes('proud')
      ) {
        targetExpr = 'love';
        targetAnim = 'excitedBounce';
      } else if (
        lowerResult.includes('haha') ||
        lowerResult.includes('joke') ||
        lowerResult.includes('smile')
      ) {
        targetExpr = 'laugh';
        targetAnim = 'greeting';
      }

      setLiveExpression(targetExpr);
      setLiveAnimation(targetAnim);

      chatRepository.updateLastMessage(userId, activeConvId, {
        id: `msg_${Date.now()}`,
        text: result.text,
        expression: targetExpr,
        animation: targetAnim,
        status: 'sent',
      });

      const finalizedConv = chatRepository.getConversation(userId, activeConvId);
      setCurrentConv(finalizedConv);
      setConversations(chatRepository.getConversations(userId));
      setStreamingMessageId(null);

      onAIComplete(result.text, targetExpr, targetAnim);
      setTimeout(() => scrollToBottom('smooth', false), 50);

      setTimeout(() => {
        setLiveExpression('neutral');
        setLiveAnimation('floatIdle');
      }, 4500);
    } catch (err) {
      if (err.name === 'AbortError') {
        chatRepository.updateLastMessage(userId, activeConvId, {
          text: accumulatedText ? `${accumulatedText} (stopped)` : 'Generation stopped.',
          status: 'sent',
        });
        onAICancel();
      } else {
        console.error('Chat error:', err);
        const errorText =
          err.message && err.message.includes('API key')
            ? 'API key error. Please check your configuration.'
            : "Hey little sis, I had a little hiccup reaching the cloud. Tap retry below and I'll jump right back in!";

        chatRepository.updateLastMessage(userId, activeConvId, {
          text: errorText,
          status: 'error',
        });
        onAIFailure(errorText);

        if (!inputMessage && lastSubmittedTextRef.current) {
          setInputMessage(lastSubmittedTextRef.current);
        }
      }

      const refreshed = chatRepository.getConversation(userId, activeConvId);
      setCurrentConv(refreshed);
      setStreamingMessageId(null);
      setLiveAnimation('floatIdle');
      setLiveExpression('neutral');
    } finally {
      abortControllerRef.current = null;
    }
  };

  // 9. Regenerate
  const handleRegenerate = async () => {
    if (!currentConv || isGenerating) return;
    const msgs = currentConv.messages;
    if (msgs.length === 0) return;

    let lastUserMsg = null;
    for (let i = msgs.length - 1; i >= 0; i--) {
      if (msgs[i].role === 'user') {
        lastUserMsg = msgs[i];
        break;
      }
    }

    if (lastUserMsg) {
      await handleSendMessage(lastUserMsg.text);
    }
  };

  const handleRetry = async () => {
    await handleRegenerate();
  };

  const handleEditUserMessage = async (msgId, newText) => {
    if (isGenerating || !currentConv) return;
    const msgs = currentConv.messages;
    const targetIdx = msgs.findIndex((m) => m.id === msgId);
    if (targetIdx === -1) return;

    const priorMsgs = msgs.slice(0, targetIdx);
    const updatedConv = {
      ...currentConv,
      messages: priorMsgs,
      updatedAt: new Date().toISOString(),
    };

    const allConvs = chatRepository.getConversations(userId).map((c) =>
      c.id === activeConvId ? updatedConv : c
    );
    chatRepository.saveConversations(userId, allConvs);
    setCurrentConv(updatedConv);

    await handleSendMessage(newText);
  };

  const handleClearCurrentConversation = () => {
    if (!currentConv || !activeConvId) return;
    if (window.confirm('Clear all messages in this conversation?')) {
      const updatedConv = {
        ...currentConv,
        messages: [],
        updatedAt: new Date().toISOString(),
      };
      const allConvs = chatRepository.getConversations(userId).map((c) =>
        c.id === activeConvId ? updatedConv : c
      );
      chatRepository.saveConversations(userId, allConvs);
      setCurrentConv(updatedConv);
      setIsMenuOpen(false);
      setIsChatSheetOpen(false);
    }
  };

  const handleVoiceInput = () => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    if (isListening) {
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        setInputMessage((prev) => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
        setIsChatSheetOpen(true);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognition.start();
    } catch (err) {
      console.error('Speech recognition error:', err);
      setIsListening(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (e) => {
    setInputMessage(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = `${Math.min(e.target.scrollHeight, 120)}px`;
    if (!isChatSheetOpen && e.target.value.trim().length > 0) {
      setIsChatSheetOpen(true);
    }
  };

  const messages = currentConv?.messages || [];

  return (
    <div className={styles.showcaseOuterWrapper}>
      {/* Mobile Viewport Frame (390px × 844px, 48px border-radius) */}
      <div
        className={`${styles.mobileViewportFrame} ${
          isChatSheetOpen ? styles.stateChat : styles.stateWelcome
        }`}
      >
        {/* Background Sky: Cosmic midnight-indigo with micro-star particles */}
        <div className={styles.cosmicSkyBackground}>
          <div className={styles.starParticlesLayer} />
          <div className={styles.ambientLightFlares} />
        </div>

        {/* Top Navigation Bar: Back Button, Header Mascot, Menu */}
        <header className={styles.topNavigation}>
          {/* Back button (fades in on chat sheet expansion) */}
          <div
            className={`${styles.backButtonWrap} ${
              isChatSheetOpen ? styles.backButtonVisible : ''
            }`}
          >
            <LiquidGlassButton
              variant="circle"
              size="sm"
              shader={false}
              onClick={() => setIsChatSheetOpen(false)}
              ariaLabel="Back to welcome screen"
              title="Back to home"
            >
              <ChevronLeft size={20} strokeWidth={2.3} />
            </LiquidGlassButton>
          </div>

          {/* Docked Mascot Title when in Chat state */}
          <div
            className={`${styles.dockedCompanionBadge} ${
              isChatSheetOpen ? styles.dockedBadgeVisible : ''
            }`}
          >
            <span className={styles.dockedCompanionName}>AI Companion</span>
            <div className={styles.dockedStatusRow}>
              <span className={styles.onlineDot} />
              <span className={styles.onlineLabel}>Online</span>
            </div>
          </div>

          {/* Top-Right Circular Glassmorphic Menu Button (...) */}
          <div className={styles.menuContainer} ref={menuRef}>
            <LiquidGlassButton
              variant="circle"
              size="sm"
              shader={false}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
              ariaLabel="More options"
              title="Options"
            >
              <MoreHorizontal size={18} strokeWidth={2.4} />
            </LiquidGlassButton>

            {isMenuOpen && (
              <div className={styles.dropdownMenu} role="menu">
                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => {
                    setIsMenuOpen(false);
                    setIsDrawerOpen(true);
                  }}
                >
                  <Sparkles size={16} />
                  <span>Conversation History</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate('/explore');
                  }}
                >
                  <Sparkles size={16} />
                  <span>3D Companion Studio</span>
                </button>

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={() => {
                    setIsMenuOpen(false);
                    navigate('/settings');
                  }}
                >
                  <Sliders size={16} />
                  <span>Personality & Settings</span>
                </button>

                <div className={styles.dropdownDivider} />

                <button
                  type="button"
                  className={styles.dropdownItem}
                  onClick={handleClearCurrentConversation}
                >
                  <RotateCcw size={16} />
                  <span>Clear Messages</span>
                </button>

                {authEnabled && (
                  <button
                    type="button"
                    className={`${styles.dropdownItem} ${styles.dangerItem}`}
                    onClick={() => {
                      setIsMenuOpen(false);
                      signOut();
                    }}
                  >
                    <LogOut size={16} />
                    <span>Sign Out</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </header>

        {/* 1. Initial State: Hero Editorial Typography ("Hello! I'm here for you.") */}
        <div
          className={`${styles.heroTextContainer} ${
            isChatSheetOpen ? styles.heroTextHidden : ''
          }`}
        >
          <span className={styles.heroGreeting}>H e l l o !</span>
          <h1 className={styles.heroHeadline}>
            I’m here<br />for you.
          </h1>
          <p className={styles.heroSubtext}>
            Ask anything, share your thoughts,<br />or just chat with me. 💙
          </p>
        </div>

        {/* 2. 3D Floating Mascot Centerpiece with Gliding Morph Animation */}
        <div
          className={`${styles.mascotMorphWrapper} ${
            isChatSheetOpen ? styles.mascotMorphedToHeader : ''
          }`}
          onClick={handleMascotTap}
          title="Drag to orbit 360°, tap to spin!"
        >
          <CompanionScene
            compact={isChatSheetOpen}
            width="100%"
            height={isChatSheetOpen ? '62px' : '250px'}
            expression={liveExpression}
            animation={liveAnimation}
            aiState={aiState}
            interactive={true}
          />
        </div>

        {/* Welcome Primary Liquid-Glass CTA Button */}
        <div
          className={`${styles.welcomeCtaWrapper} ${
            isChatSheetOpen ? styles.welcomeCtaHidden : ''
          }`}
        >
          <LiquidGlassButton
            size="sm"
            label="Start Chatting"
            onClick={() => setIsChatSheetOpen(true)}
          />
        </div>

        {/* 3. Multi-Layered Sky Crystal SVG Waves with State-Driven Wave Expansion */}
        <div
          className={`${styles.layeredWaveSheet} ${
            isChatSheetOpen ? styles.waveSheetExpanded : ''
          }`}
        >
          {/* Layered Organic SVG Waves (Rendered when in welcome state) */}
          <div className={styles.waveHeaderLayer}>
            <svg
              className={styles.svgWaveBack}
              viewBox="0 0 1440 220"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0,80 C 320,180 680,20 1020,120 C 1220,170 1380,110 1440,90 L 1440,220 L 0,220 Z"
                fill="rgba(29, 140, 248, 0.14)"
              />
            </svg>
            <svg
              className={styles.svgWaveMid}
              viewBox="0 0 1440 220"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0,110 C 280,40 640,160 980,80 C 1180,30 1340,90 1440,110 L 1440,220 L 0,220 Z"
                fill="rgba(122, 196, 255, 0.34)"
              />
            </svg>
            <svg
              className={styles.svgWaveFront}
              viewBox="0 0 1440 220"
              preserveAspectRatio="none"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M 0,130 C 380,70 760,170 1120,110 C 1280,80 1380,120 1440,130 L 1440,220 L 0,220 Z"
                fill="#F5FAFF"
              />
            </svg>
          </div>

          {/* Active Chat Surface: Fades in on wave rise */}
          <div
            className={`${styles.chatSheetBody} ${
              isChatSheetOpen ? styles.chatBodyVisible : ''
            }`}
          >
            {/* Scrollable Conversation History */}
            <div
              ref={messagesContainerRef}
              onScroll={handleScroll}
              className={styles.messagesScrollContainer}
            >
              {messages.length === 0 ? (
                /* Starter Prompt Chips inside the expanded sheet */
                <div className={styles.promptsGridInSheet}>
                  <p className={styles.promptHelperText}>
                    What’s on your mind today, {displayName}?
                  </p>
                  <div className={styles.promptChipsFlex}>
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        className={styles.sheetPromptChip}
                        onClick={() => handleSendMessage(prompt)}
                      >
                        <Sparkles size={14} className={styles.promptSparkleIcon} />
                        <span>{prompt}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className={styles.messageListWrap}>
                  {messages.map((msg, idx) => (
                    <MessageBubble
                      key={msg.id || idx}
                      message={msg}
                      sisterName={displayName}
                      onRetry={handleRetry}
                      onRegenerate={handleRegenerate}
                      onEdit={handleEditUserMessage}
                      isLastAssistant={
                        idx === messages.length - 1 && msg.role === 'assistant'
                      }
                      isStreaming={msg.id === streamingMessageId}
                    />
                  ))}
                  <div ref={messagesEndRef} />
                </div>
              )}
            </div>

            {/* Jump to Latest Floating Pill */}
            {showScrollBottomBtn && (
              <div className={styles.jumpBottomWrap}>
                <LiquidGlassButton
                  size="xs"
                  shader={false}
                  tone="solid"
                  showDivider={false}
                  icon={<ArrowDown size={13} />}
                  label="New messages"
                  onClick={() => scrollToBottom('smooth', true)}
                  ariaLabel="Jump to latest message"
                />
              </div>
            )}
          </div>

          {/* 4. Bottom Input Bar: Anchored over the sky-glass wave base */}
          <div className={styles.pinnedBottomInputBar}>
            {/* Left Circular Liquid-Glass Button (+) */}
            <LiquidGlassButton
              variant="circle"
              size="md"
              shader={false}
              onClick={handleNewConversation}
              title="New Chat / History"
              ariaLabel="New chat"
            >
              <Plus size={20} strokeWidth={2.4} />
            </LiquidGlassButton>

            {/* Center Pill-Shaped Input Field */}
            <div className={styles.pillInputField}>
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputMessage}
                onFocus={() => {
                  if (!isChatSheetOpen) setIsChatSheetOpen(true);
                }}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={
                  isChatSheetOpen ? 'Type a message...' : 'Message me anything...'
                }
                className={styles.pillTextarea}
                disabled={isGenerating && !abortControllerRef.current}
                aria-label="Message Big Brother"
              />

              {/* Right-aligned Microphone Icon inside pill */}
              <button
                type="button"
                className={`${styles.micIconBtn} ${
                  isListening ? styles.micActivePulse : ''
                }`}
                onClick={handleVoiceInput}
                title={isListening ? 'Listening…' : 'Voice input'}
                aria-label="Voice input"
              >
                {isListening ? (
                  <MicOff size={18} color="#D4193C" />
                ) : (
                  <Mic size={18} color="#0E5CAD" />
                )}
              </button>
            </div>

            {/* Right Circular Liquid-Glass Send / Stop Button */}
            {isGenerating ? (
              <LiquidGlassButton
                variant="circle"
                size="md"
                shader={false}
                theme="cherry-cola"
                tone="solid"
                onClick={handleStopGeneration}
                title="Stop generating"
                ariaLabel="Stop generating"
              >
                <Square size={13} fill="#FFFFFF" color="#FFFFFF" />
              </LiquidGlassButton>
            ) : (
              <LiquidGlassButton
                variant="circle"
                size="md"
                shader={true}
                onClick={() => handleSendMessage()}
                disabled={!inputMessage.trim()}
                title="Send message"
                ariaLabel="Send message"
              >
                <ArrowRight size={18} strokeWidth={2.4} />
              </LiquidGlassButton>
            )}
          </div>
        </div>

        {/* Conversation Drawer */}
        <ConversationDrawer
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          conversations={conversations}
          activeId={activeConvId}
          onSelectConversation={handleSelectConversation}
          onNewConversation={handleNewConversation}
          onRenameConversation={handleRenameConversation}
          onDeleteConversation={handleDeleteConversation}
        />
      </div>
    </div>
  );
}
