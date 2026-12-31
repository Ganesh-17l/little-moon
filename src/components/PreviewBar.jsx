import React, { useState } from 'react';
import { Eye } from 'lucide-react';
import styles from './PreviewBar.module.css';

export default function PreviewBar({
  currentStage,
  isSimulating,
  onSelectCountdown,
  onTestThreeSeconds,
  onSelectNotification,
  onSelectLetter,
  onSelectGarden,
  onSelectFinale,
  onSelectEnd,
}) {
  // 'collapsed' (tiny bright chip) | 'expanded' (light vertical popover) | 'hidden' (faint dot)
  const [panelMode, setPanelMode] = useState('collapsed');

  if (panelMode === 'hidden') {
    return (
      <div className={styles.root} role="region" aria-label="Preview controls">
        <button
          type="button"
          className={styles.reopenDot}
          onClick={() => setPanelMode('collapsed')}
          aria-label="Show preview controls"
          title="Show preview controls"
        >
          <span className={styles.dotCore} aria-hidden="true" />
        </button>
      </div>
    );
  }

  if (panelMode === 'collapsed') {
    return (
      <div className={styles.root} role="region" aria-label="Preview controls">
        <button
          type="button"
          className={styles.chip}
          onClick={() => setPanelMode('expanded')}
          aria-label="Open preview controls"
          aria-expanded={false}
          title="Preview stages"
        >
          <Eye size={12} strokeWidth={1.7} aria-hidden="true" />
          <span>Preview</span>
        </button>
      </div>
    );
  }

  const closeAfter = (fn) => () => {
    setPanelMode('collapsed');
    fn();
  };

  return (
    <div className={styles.root} role="region" aria-label="Preview controls">
      <div className={styles.popover}>
        <div className={styles.header}>
          <span className={styles.microLabel}>PREVIEW</span>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => setPanelMode('collapsed')}
            aria-label="Collapse preview menu"
            aria-expanded={true}
          >
            Done
          </button>
        </div>

        <nav className={styles.list} aria-label="Jump to stage">
          <button
            type="button"
            className={`${styles.item} ${
              currentStage === 'countdown' && !isSimulating ? styles.itemActive : ''
            }`}
            onClick={closeAfter(onSelectCountdown)}
          >
            Countdown
          </button>
          <button
            type="button"
            className={`${styles.item} ${isSimulating ? styles.itemActive : ''}`}
            onClick={closeAfter(onTestThreeSeconds)}
          >
            {isSimulating ? 'Testing…' : 'Test 3s'}
          </button>
          <button
            type="button"
            className={`${styles.item} ${
              currentStage === 'notification' ? styles.itemActive : ''
            }`}
            onClick={closeAfter(onSelectNotification)}
          >
            Notification
          </button>
          <button
            type="button"
            className={`${styles.item} ${currentStage === 'letter' ? styles.itemActive : ''}`}
            onClick={closeAfter(onSelectLetter)}
          >
            Letter
          </button>
          <button
            type="button"
            className={`${styles.item} ${currentStage === 'garden' ? styles.itemActive : ''}`}
            onClick={closeAfter(onSelectGarden)}
          >
            Garden
          </button>
          <button
            type="button"
            className={`${styles.item} ${currentStage === 'finale' ? styles.itemActive : ''}`}
            onClick={closeAfter(onSelectFinale)}
          >
            Finale
          </button>
          <button
            type="button"
            className={`${styles.item} ${currentStage === 'end' ? styles.itemActive : ''}`}
            onClick={closeAfter(onSelectEnd)}
          >
            End
          </button>

          <span className={styles.divider} aria-hidden="true" />

          <button
            type="button"
            className={styles.hideItem}
            onClick={() => setPanelMode('hidden')}
            aria-label="Hide preview controls"
          >
            Hide
          </button>
        </nav>
      </div>
    </div>
  );
}
