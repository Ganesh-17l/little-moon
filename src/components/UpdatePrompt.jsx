import React, { useState, useEffect } from 'react';
import { X, ArrowUpCircle } from 'lucide-react';
import { onServiceWorkerUpdate, applyUpdate } from '../utils/serviceWorkerRegistration';
import LiquidGlassButton from './LiquidGlassButton/LiquidGlassButton';
import styles from './UpdatePrompt.module.css';

const UpdatePrompt = () => {
  const [showPrompt, setShowPrompt] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const isDismissed = sessionStorage.getItem('little_moon_update_dismissed') === 'true';

    const unsubscribe = onServiceWorkerUpdate(({ isUpdateAvailable }) => {
      if (isUpdateAvailable && !isDismissed) {
        setShowPrompt(true);
      } else if (!isUpdateAvailable) {
        setShowPrompt(false);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const handleUpdate = () => {
    setIsUpdating(true);
    sessionStorage.removeItem('little_moon_update_dismissed');
    applyUpdate();
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    sessionStorage.setItem('little_moon_update_dismissed', 'true');
  };

  if (!showPrompt) {
    return null;
  }

  return (
    <aside className={styles.promptContainer} aria-label="App update notification">
      <div className={styles.promptCard} role="status" aria-live="polite">
        <span className={styles.titleText}>Update Available</span>
        <div className={styles.actionsSection}>
          <LiquidGlassButton
            size="xs"
            shader={false}
            tone="solid"
            label={isUpdating ? 'Updating…' : 'Update'}
            showDivider={false}
            icon={<ArrowUpCircle size={14} />}
            onClick={handleUpdate}
            disabled={isUpdating}
            ariaLabel="Update to the latest version"
          />
          <button
            type="button"
            className={styles.dismissButton}
            onClick={handleDismiss}
            aria-label="Dismiss update notification"
            title="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </aside>
  );
};

export default UpdatePrompt;
