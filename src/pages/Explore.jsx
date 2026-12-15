import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, ChevronLeft } from 'lucide-react';
import CompanionScene from '../components/Companion3D/CompanionScene';
import LiquidGlassButton from '../components/LiquidGlassButton/LiquidGlassButton';
import { useCompanion } from '../context/CompanionContext';
import styles from './Explore.module.css';

const EXPRESSION_LIST = [
  { key: 'neutral', name: 'Neutral', icon: '● ●' },
  { key: 'happy', name: 'Happy', icon: '∩ ∩' },
  { key: 'love', name: 'Heart Eyes', icon: '♥ ♥' },
  { key: 'curious', name: 'Curious', icon: '● ◕' },
  { key: 'content', name: 'Content', icon: '◡ ◡' },
  { key: 'laugh', name: 'Laughing', icon: '⌒ ⌒' },
];

const ANIMATION_LIST = [
  { key: 'floatIdle', name: 'Float Idle' },
  { key: 'hover', name: 'Hover' },
  { key: 'greeting', name: 'Greeting' },
  { key: 'excitedBounce', name: 'Bounce' },
  { key: 'tiltLeft', name: 'Tilt Left' },
  { key: 'tiltRight', name: 'Tilt Right' },
];

const Explore = () => {
  const navigate = useNavigate();
  const { setExpression, setAnimation } = useCompanion();
  const [activeExpr, setActiveExpr] = useState('neutral');
  const [activeAnim, setActiveAnim] = useState('floatIdle');
  const [appliedLive, setAppliedLive] = useState(false);

  const handleApplyToLiveCompanion = () => {
    setExpression(activeExpr);
    setAnimation(activeAnim);
    setAppliedLive(true);
    setTimeout(() => setAppliedLive(false), 2200);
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
        <span className={styles.headerDate}>Interactive Rig Preview</span>
        <h1 className={styles.mainTitle}>Companion Studio</h1>
        <p className={styles.subtitle}>
          Preview and test 3D character physics, conformal eye expressions, and motion dynamics. Changes here are isolated to the preview stage unless explicitly applied to the active companion.
        </p>
      </header>

      {/* 3D Viewport Card */}
      <section className={styles.viewportCard}>
        <CompanionScene
          expression={activeExpr}
          animation={activeAnim}
          height="310px"
          interactive={true}
        />
        <div className={styles.viewportFooter}>
          <span className={styles.footerHint}>Drag horizontally to rotate 360°</span>
          <LiquidGlassButton
            size="xs"
            theme={appliedLive ? 'mint-jade' : 'sapphire-mist'}
            icon={appliedLive ? <Check size={14} /> : <Sparkles size={14} />}
            label={appliedLive ? 'Applied to Live Companion' : 'Apply to Live Companion'}
            showDivider={false}
            onClick={handleApplyToLiveCompanion}
            title="Set current preview on active companion"
          />
        </div>
      </section>

      {/* Expression Controls */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Eye Expressions</span>
        <div className={styles.chipGrid}>
          {EXPRESSION_LIST.map((expr) => (
            <button
              key={expr.key}
              type="button"
              className={`${styles.controlChip} ${
                activeExpr === expr.key ? styles.controlChipActive : ''
              }`}
              onClick={() => setActiveExpr(expr.key)}
            >
              <span className={styles.chipIcon}>{expr.icon}</span>
              <span>{expr.name}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Animation Controls */}
      <section className={styles.group}>
        <span className={styles.groupCaption}>Motion Animations</span>
        <div className={styles.chipGrid}>
          {ANIMATION_LIST.map((anim) => (
            <button
              key={anim.key}
              type="button"
              className={`${styles.controlChip} ${
                activeAnim === anim.key ? styles.controlChipActive : ''
              }`}
              onClick={() => setActiveAnim(anim.key)}
            >
              <span>{anim.name}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
};

export default Explore;
