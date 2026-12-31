import React from 'react';
import { Bell, BellRing, Volume2, VolumeX } from 'lucide-react';
import { SURPRISE_CONFIG } from '../config/surpriseConfig';
import styles from './CountdownStage.module.css';

function padTwo(value) {
  return String(value).padStart(2, '0');
}

function DigitPair({ value }) {
  const str = padTwo(value);
  return (
    <span className={styles.digitPair}>
      <span className={styles.digitSlot}>
        <span key={`t-${str[0]}`} className={styles.digitGlyph}>
          {str[0]}
        </span>
      </span>
      <span className={styles.digitSlot}>
        <span key={`o-${str[1]}`} className={styles.digitGlyph}>
          {str[1]}
        </span>
      </span>
    </span>
  );
}

export default function CountdownStage({
  countdown,
  soundEnabled,
  onToggleSound,
  isNative = false,
  alertScheduled = false,
  onEnableAlert,
}) {
  const copy = SURPRISE_CONFIG.countdown;
  const showDays = countdown.days > 0;

  const columns = showDays
    ? [
        { key: 'days', value: countdown.days, unit: 'DAYS' },
        { key: 'hours', value: countdown.hours, unit: 'HOURS' },
        { key: 'minutes', value: countdown.minutes, unit: 'MINUTES' },
        { key: 'seconds', value: countdown.seconds, unit: 'SECONDS' },
      ]
    : [
        { key: 'hours', value: countdown.hours, unit: 'HOURS' },
        { key: 'minutes', value: countdown.minutes, unit: 'MINUTES' },
        { key: 'seconds', value: countdown.seconds, unit: 'SECONDS' },
      ];

  return (
    <div className={styles.stage}>
      <div className={styles.topRightControls}>
        {isNative && onEnableAlert && (
          <button
            type="button"
            className={`${styles.iconControl} ${alertScheduled ? styles.iconControlActive : ''}`}
            onClick={onEnableAlert}
            aria-label={
              alertScheduled
                ? 'Midnight notification scheduled'
                : 'Enable midnight notification'
            }
            title={alertScheduled ? 'Midnight alert set' : 'Notify me at midnight'}
          >
            {alertScheduled ? (
              <BellRing size={17} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Bell size={17} strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        )}

        <button
          type="button"
          className={styles.iconControl}
          onClick={onToggleSound}
          aria-label={soundEnabled ? 'Mute midnight chime' : 'Enable midnight chime'}
          title={soundEnabled ? 'Sound on' : 'Sound off'}
        >
          {soundEnabled ? (
            <Volume2 size={18} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <VolumeX size={18} strokeWidth={1.5} aria-hidden="true" />
          )}
        </button>
      </div>

      <main className={styles.stack}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>

        <h1 className={styles.heading}>
          <span className={styles.headingMask}>
            <span className={styles.headingRise}>
              {copy.heading} <span className={styles.yearDisplay}>{copy.year}</span>
            </span>
          </span>
        </h1>

        <div
          className={styles.clockRow}
          role="timer"
          aria-label="Countdown to midnight 2027 IST"
        >
          {columns.map((col, idx) => (
            <React.Fragment key={col.key}>
              <div className={styles.column}>
                <DigitPair value={col.value} />
                <span className={styles.unit}>{col.unit}</span>
              </div>
              {idx < columns.length - 1 && (
                <span className={styles.hairlineTick} aria-hidden="true" />
              )}
            </React.Fragment>
          ))}
        </div>

        <p className={styles.timezone}>{copy.timezoneLabel}</p>
        <p className={styles.whisper}>{copy.whisper}</p>
      </main>
    </div>
  );
}
