import React, { useState, useEffect } from 'react';
import { useCompanion } from '../../context/CompanionContext';
import { generate3DCompanionSnapshot } from '../../utils/companion3DAvatar';
import styles from './CompanionAvatar.module.css';

/**
 * 3D Companion Avatar Component.
 * Displays the authentic Three.js 3D companion character model (glossy pearl sphere,
 * spreading sky-silk petal wings, crescent moon charm, and catchlight eyes)
 * with zero per-bubble WebGL overhead.
 */
export default function CompanionAvatar({
  size = 'md', // 'sm' (36px), 'md' (52px), 'lg' (72px)
  expression = 'neutral',
  className = '',
  onClick,
}) {
  const { aiState } = useCompanion();
  const [avatarSrc, setAvatarSrc] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (
      generate3DCompanionSnapshot(expression) ||
      window.__COMPANION_3D_LIVE_SNAPSHOT_V3__ ||
      localStorage.getItem('companion_3d_avatar_v3_live') ||
      ''
    );
  });

  useEffect(() => {
    const src =
      generate3DCompanionSnapshot(expression) ||
      window.__COMPANION_3D_LIVE_SNAPSHOT_V3__ ||
      localStorage.getItem('companion_3d_avatar_v3_live');
    if (src) {
      setAvatarSrc(src);
    }

    const handleUpdate = (e) => {
      if (e.detail && !generate3DCompanionSnapshot(expression)) {
        setAvatarSrc(e.detail);
      }
    };

    window.addEventListener('companion-avatar-updated', handleUpdate);
    return () => {
      window.removeEventListener('companion-avatar-updated', handleUpdate);
    };
  }, [expression]);

  const isThinking = aiState === 'thinking';
  const isStreaming = aiState === 'streaming';

  return (
    <div
      className={`${styles.avatarContainer} ${styles[size]} ${
        isThinking ? styles.isThinking : ''
      } ${isStreaming ? styles.isStreaming : ''} ${className}`}
      onClick={onClick}
      role="img"
      aria-label="3D AI Companion Avatar"
    >
      {/* Ambient Sky-Blue Glow Halo */}
      <div className={styles.ambientHalo} />

      {/* Authentic Three.js 3D Companion Snapshot */}
      {avatarSrc ? (
        <img
          src={avatarSrc}
          alt="3D Companion Mascot"
          className={styles.companion3dImage}
          loading="eager"
        />
      ) : (
        <div className={styles.fallbackLoadingOrb} />
      )}
    </div>
  );
}
