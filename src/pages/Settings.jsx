import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Smartphone,
  Layers,
  HardDrive,
  Trash2,
  User,
  LogOut,
  ChevronRight,
  ChevronLeft,
  RotateCcw,
  MessageSquare,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { useCompanion } from '../context/CompanionContext';
import { chatRepository } from '../utils/chatRepository';
import AuthModal from '../components/AuthModal';
import LiquidGlassButton from '../components/LiquidGlassButton/LiquidGlassButton';
import styles from './Settings.module.css';

const TONE_OPTIONS = [
  { key: 'caring', label: 'Caring & Warm', desc: 'Protective affection and gentle reassurance' },
  { key: 'playful', label: 'Playful & Witty', desc: 'Brotherly banter, humor, and fun teasing' },
  { key: 'wise', label: 'Wise & Grounding', desc: 'Thoughtful perspective and steady advice' },
  { key: 'protective', label: 'Unwavering Shield', desc: 'Fiercely supportive and encouraging' },
];

const Settings = () => {
  const navigate = useNavigate();
  const { resetState } = useApp();
  const { user, profile, role, isAuthenticated, signOut, authEnabled } = useAuth();
  const { personality, updatePersonality, resetPersonality } = useCompanion();
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [saveToast, setSaveToast] = useState(false);

  const userId = user?.id || 'default_sister';

  const handleNicknameChange = (e) => {
    updatePersonality({ sisterNickname: e.target.value });
  };

  const handleToneChange = (toneKey) => {
    updatePersonality({ tone: toneKey });
    showToast();
  };

  const handleInstructionsChange = (e) => {
    updatePersonality({ customInstructions: e.target.value });
  };

  const handleHistoryLimitChange = (e) => {
    updatePersonality({ historyLimit: parseInt(e.target.value, 10) || 12 });
  };

  const showToast = () => {
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  const handleClearChatHistory = () => {
    if (window.confirm('Delete all saved conversations and messages with Big Brother?')) {
      chatRepository.clearAll(userId);
      window.location.reload();
    }
  };

  const handleClearCache = () => {
    if (window.confirm('Reset all local storage data to defaults?')) {
      resetState();
      window.location.reload();
    }
  };

  return (
    <div className={`${styles.container} animate-apple-in`}>
      <div className={styles.topNavRow}>
        <LiquidGlassButton
          size="xs"
          shader={false}
          icon={<ChevronLeft size={15} />}
          label="Back to Chat"
          showDivider={false}
          onClick={() => navigate('/')}
        />
      </div>

      <header className={styles.topHeader}>
        <span className={styles.headerDate}>Preferences</span>
        <h1 className={styles.mainTitle}>Settings</h1>
      </header>

      {/* Account & Security Group */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Account & Identity</span>
        <div className={styles.groupedList}>
          {!authEnabled ? (
            <div className={styles.itemRow}>
              <div className={styles.itemLeft}>
                <User size={18} color="#0E5CAD" strokeWidth={1.9} />
                <div>
                  <div className={styles.itemTitle}>Local Mode</div>
                  <div className={styles.itemSubtitle}>
                    Login system disabled — conversations stay on this device
                  </div>
                </div>
              </div>
              <span className={styles.badgeRole}>Active</span>
            </div>
          ) : isAuthenticated ? (
            <>
              <div className={styles.itemRow}>
                <div className={styles.itemLeft}>
                  <User size={18} color="#0E5CAD" strokeWidth={1.9} />
                  <div>
                    <div className={styles.itemTitle}>{profile?.display_name || user?.email}</div>
                    <div className={styles.itemSubtitle}>{user?.email}</div>
                  </div>
                </div>
                <span className={styles.badgeRole}>
                  {role ? role.charAt(0).toUpperCase() + role.slice(1) : 'Authenticated'}
                </span>
              </div>
              <button
                type="button"
                className={styles.actionRowButton}
                onClick={signOut}
              >
                <div className={styles.itemLeft}>
                  <LogOut size={18} color="#0E5CAD" strokeWidth={1.9} />
                  <div>
                    <div className={styles.itemTitle}>Sign Out</div>
                    <div className={styles.itemSubtitle}>End active session on this device</div>
                  </div>
                </div>
                <ChevronRight size={16} color="rgba(14, 92, 173, 0.55)" />
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.actionRowButton}
              onClick={() => setIsAuthOpen(true)}
            >
              <div className={styles.itemLeft}>
                <User size={18} color="#0E5CAD" strokeWidth={1.9} />
                <div>
                  <div className={styles.itemTitle}>Sign In to Account</div>
                  <div className={styles.itemSubtitle}>Connect to cloud sync, chat, and AI companion</div>
                </div>
              </div>
              <ChevronRight size={16} color="rgba(14, 92, 173, 0.55)" />
            </button>
          )}
        </div>
      </section>

      {/* Companion Personality Configuration Group */}
      <section className={styles.group}>
        <div className={styles.groupHeaderRow}>
          <span className={styles.groupCaption}>Brother Personality & Preferences</span>
          {saveToast && <span className={styles.toastBadge}>Saved</span>}
        </div>
        <div className={styles.groupedList}>
          {/* Sister's Nickname */}
          <div className={styles.formRow}>
            <div className={styles.formLabelWrap}>
              <span className={styles.formLabel}>Sister's Nickname</span>
              <span className={styles.formHelp}>How Big Brother addresses you in conversation</span>
            </div>
            <input
              type="text"
              className={styles.formInput}
              value={personality.sisterNickname || 'Little Sis'}
              onChange={handleNicknameChange}
              onBlur={showToast}
              placeholder="e.g. Little Sis, Kiddo, Maya"
            />
          </div>

          {/* Tone Selector */}
          <div className={styles.formRow}>
            <div className={styles.formLabelWrap}>
              <span className={styles.formLabel}>Conversation Tone Style</span>
              <span className={styles.formHelp}>Choose the primary voice of your AI companion</span>
            </div>
            <div className={styles.toneGrid}>
              {TONE_OPTIONS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  className={`${styles.toneCard} ${
                    personality.tone === t.key ? styles.toneCardActive : ''
                  }`}
                  onClick={() => handleToneChange(t.key)}
                >
                  <span className={styles.toneLabel}>{t.label}</span>
                  <span className={styles.toneDesc}>{t.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Memories and Instructions */}
          <div className={styles.formRow}>
            <div className={styles.formLabelWrap}>
              <span className={styles.formLabel}>Custom Memory & Guidelines</span>
              <span className={styles.formHelp}>
                Things Brother should remember (e.g. your hobbies, test dates, preferences)
              </span>
            </div>
            <textarea
              className={styles.formTextarea}
              rows={3}
              value={personality.customInstructions || ''}
              onChange={handleInstructionsChange}
              onBlur={showToast}
              placeholder="e.g. I am studying for exams next week. Remind me to take breaks and drink water."
            />
          </div>

          {/* Context History Window */}
          <div className={styles.formRow}>
            <div className={styles.formLabelWrap}>
              <span className={styles.formLabel}>Context Memory Depth</span>
              <span className={styles.formHelp}>Number of recent chat turns supplied to the AI</span>
            </div>
            <select
              className={styles.formSelect}
              value={personality.historyLimit || 12}
              onChange={handleHistoryLimitChange}
            >
              <option value={6}>6 turns (Fastest response)</option>
              <option value={12}>12 turns (Recommended balance)</option>
              <option value={20}>20 turns (Deep context)</option>
            </select>
          </div>

          {/* Reset Personality Button */}
          <div className={styles.resetButtonWrap}>
            <LiquidGlassButton
              size="sm"
              fullWidth
              icon={<RotateCcw size={15} />}
              label="Reset Personality to Defaults"
              showDivider={false}
              onClick={() => {
                resetPersonality();
                showToast();
              }}
            />
          </div>
        </div>
      </section>

      {/* Chat History Management */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Conversation Storage</span>
        <div className={styles.groupedList}>
          <button
            type="button"
            className={styles.dangerButton}
            onClick={handleClearChatHistory}
          >
            <div className={styles.itemLeft}>
              <MessageSquare size={18} color="#D4193C" strokeWidth={1.9} />
              <div>
                <div className={styles.dangerTitle}>Clear All Conversations</div>
                <div className={styles.dangerSubtitle}>Delete saved conversation history with Big Brother</div>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Build Environment Group */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Deployment & Architecture</span>
        <div className={styles.groupedList}>
          <div className={styles.itemRow}>
            <div className={styles.itemLeft}>
              <Smartphone size={18} color="#0E5CAD" strokeWidth={1.9} />
              <div>
                <div className={styles.itemTitle}>Capacitor Android APK</div>
                <div className={styles.itemSubtitle}>Standalone offline packaging</div>
              </div>
            </div>
            <span className={styles.badgeSuccess}>Enabled</span>
          </div>

          <div className={styles.itemRow}>
            <div className={styles.itemLeft}>
              <Sparkles size={18} color="#0E5CAD" strokeWidth={1.9} />
              <div>
                <div className={styles.itemTitle}>AI Engine</div>
                <div className={styles.itemSubtitle}>Gemini 3.5 Flash SSE Stream</div>
              </div>
            </div>
            <span className={styles.badgeSuccess}>Active</span>
          </div>

          <div className={styles.itemRow}>
            <div className={styles.itemLeft}>
              <Layers size={18} color="#0E5CAD" strokeWidth={1.9} />
              <div>
                <div className={styles.itemTitle}>Progressive Web App</div>
                <div className={styles.itemSubtitle}>Service Worker cache engine</div>
              </div>
            </div>
            <span className={styles.badgeSuccess}>v2.0.0</span>
          </div>

          <div className={styles.itemRow}>
            <div className={styles.itemLeft}>
              <HardDrive size={18} color="#0E5CAD" strokeWidth={1.9} />
              <div>
                <div className={styles.itemTitle}>Asset Scope</div>
                <div className={styles.itemSubtitle}>Local dist bundle directory</div>
              </div>
            </div>
            <span className={styles.itemValue}>Relative (./)</span>
          </div>
        </div>
      </section>

      {/* Storage Management Group */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Data Management</span>
        <div className={styles.groupedList}>
          <button
            type="button"
            className={styles.dangerButton}
            onClick={handleClearCache}
          >
            <div className={styles.itemLeft}>
              <Trash2 size={18} color="#D4193C" strokeWidth={1.9} />
              <div>
                <div className={styles.dangerTitle}>Reset Storage</div>
                <div className={styles.dangerSubtitle}>Clear local preferences and reset to defaults</div>
              </div>
            </div>
          </button>
        </div>
      </section>

      {/* Authentication Modal */}
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
};

export default Settings;
