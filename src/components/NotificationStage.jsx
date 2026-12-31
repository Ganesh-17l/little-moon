import React from 'react';
import { ArrowRight } from 'lucide-react';
import { SURPRISE_CONFIG } from '../config/surpriseConfig';
import styles from './NotificationStage.module.css';

function LotusGlyph() {
  return (
    <div className={styles.iconSquircle} aria-hidden="true">
      <svg viewBox="0 0 32 32" width="21" height="21" fill="none">
        <path
          d="M16 6.2C13 11 12.2 15.8 16 21.4C19.8 15.8 19 11 16 6.2Z"
          fill="#FAF2EE"
          opacity="0.98"
        />
        <path
          d="M16 21.4C11.4 18.6 8.3 15 7.4 11C11.2 11.7 14.3 14.8 16 21.4Z"
          fill="#FAF2EE"
          opacity="0.76"
        />
        <path
          d="M16 21.4C20.6 18.6 23.7 15 24.6 11C20.8 11.7 17.7 14.8 16 21.4Z"
          fill="#FAF2EE"
          opacity="0.76"
        />
        <path
          d="M10.5 23C13.6 24.4 18.4 24.4 21.5 23"
          stroke="#FAF2EE"
          strokeWidth="1.2"
          strokeLinecap="round"
          opacity="0.86"
        />
      </svg>
    </div>
  );
}

export default function NotificationStage({ onOpen }) {
  const copy = SURPRISE_CONFIG.notification;

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen();
    }
  };

  return (
    <div className={styles.stage}>
      {/* Gracefully blurred midnight echo behind top lock-screen banner */}
      <div className={styles.blurredBackdrop} aria-hidden="true">
        <p className={styles.echoYear}>2027</p>
        <div className={styles.echoClock}>
          <span>00</span>
          <span className={styles.echoTick} />
          <span>00</span>
          <span className={styles.echoTick} />
          <span>00</span>
        </div>
      </div>

      {/* Flagship Dark Translucent Plum Lock-Screen Notification Banner */}
      <div
        className={styles.banner}
        role="button"
        tabIndex={0}
        onClick={onOpen}
        onKeyDown={handleKeyDown}
        aria-label={`${copy.title}. ${copy.cta}`}
      >
        <span className={styles.sheenOnce} aria-hidden="true" />

        <div className={styles.row}>
          <LotusGlyph />

          <div className={styles.body}>
            <div className={styles.meta}>
              <span className={styles.appLabel}>{copy.app}</span>
              <span className={styles.timeLabel}>{copy.time}</span>
            </div>

            <p className={styles.title}>{copy.title}</p>
            <p className={styles.quote}>{copy.quote}</p>

            <div className={styles.actionRow}>
              <span className={styles.openPill}>
                <span className={styles.pillSpecular} aria-hidden="true" />
                <span className={styles.pillText}>
                  <span>{copy.cta}</span>
                  <ArrowRight
                    size={13}
                    strokeWidth={1.75}
                    className={styles.pillArrow}
                    aria-hidden="true"
                  />
                </span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
