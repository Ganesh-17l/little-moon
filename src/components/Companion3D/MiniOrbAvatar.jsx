import React from 'react';
import { useCompanion } from '../../context/CompanionContext';
import styles from './MiniOrbAvatar.module.css';

export default function MiniOrbAvatar({ size = 'md', stateOverride }) {
  const { aiState, expression } = useCompanion();
  const activeState = stateOverride || aiState || 'idle';

  return (
    <div
      className={`${styles.avatarWrapper} ${styles[size]} ${styles[activeState]}`}
      role="img"
      aria-label="Little Moon Orb Companion"
    >
      {/* Translucent Lavender Wing Left */}
      <span className={`${styles.wing} ${styles.wingLeft}`} />

      {/* Ambient Pulsing Glow Halo */}
      <span className={styles.glowHalo} />

      {/* Glossy Pearl White Orb Core */}
      <div className={styles.orbCore}>
        <div className={styles.specularHighlight} />

        {/* Dynamic Conformal Eye Dots */}
        <div className={`${styles.eyesContainer} ${styles[expression] || ''}`}>
          <span className={styles.eye} />
          <span className={styles.eye} />
        </div>
      </div>

      {/* Translucent Lavender Wing Right */}
      <span className={`${styles.wing} ${styles.wingRight}`} />
    </div>
  );
}
