import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SURPRISE_CONFIG } from '../config/surpriseConfig';
import { playPageTurn, playSealAndOpen } from '../utils/chimeAudio';
import styles from './LetterScene.module.css';

function splitSentences(text) {
  const matches = text.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g);
  return matches ? matches.map((s) => s.trim()).filter(Boolean) : [text];
}

function CornerSprig({ className }) {
  return (
    <svg className={className} viewBox="0 0 180 180" fill="none" aria-hidden="true">
      <path d="M12 168 C48 128 84 88 148 28" stroke="#D8B37C" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M52 126 C38 112 36 96 42 84 C54 90 60 106 52 126 Z" stroke="#D8B37C" strokeWidth="1" />
      <path d="M78 96 C92 98 106 94 116 86 C104 78 88 80 78 96 Z" stroke="#D8B37C" strokeWidth="1" />
      <path d="M104 70 C90 56 88 42 94 30 C106 36 112 52 104 70 Z" stroke="#D8B37C" strokeWidth="1" />
      <circle cx="150" cy="26" r="4" stroke="#D8B37C" strokeWidth="1" />
      <circle cx="132" cy="44" r="2.2" fill="#D8B37C" />
    </svg>
  );
}

function VintageStamp() {
  return (
    <div className={styles.stampCluster} aria-hidden="true">
      {/* Subtle circular postal mark rings */}
      <svg className={styles.postmark} viewBox="0 0 76 52" fill="none">
        <circle cx="26" cy="26" r="19" stroke="rgba(122, 82, 54, 0.34)" strokeWidth="0.9" />
        <circle cx="26" cy="26" r="13" stroke="rgba(122, 82, 54, 0.24)" strokeWidth="0.7" />
        <path d="M40 19 Q56 16 74 20 M42 26 Q56 23 74 27 M40 33 Q56 30 74 34" stroke="rgba(122, 82, 54, 0.28)" strokeWidth="0.8" />
      </svg>
      <div className={styles.stamp}>
        <span className={styles.stampStar}>✦</span>
        <span className={styles.stampYear}>2027</span>
      </div>
    </div>
  );
}

function PressedLeafWatermark() {
  return (
    <svg className={styles.leafWatermark} viewBox="0 0 180 220" fill="none" aria-hidden="true">
      <path d="M90 210 C86 150 88 92 92 18" stroke="#9C7242" strokeWidth="1.2" />
      <path d="M90 172 C58 162 38 142 36 118 C64 126 82 146 90 172 Z" stroke="#9C7242" strokeWidth="1" />
      <path d="M90 148 C122 138 142 118 144 94 C116 102 98 122 90 148 Z" stroke="#9C7242" strokeWidth="1" />
      <path d="M90 118 C62 108 46 90 44 70 C68 76 82 94 90 118 Z" stroke="#9C7242" strokeWidth="1" />
      <path d="M90 94 C118 84 134 66 136 46 C112 52 98 70 90 94 Z" stroke="#9C7242" strokeWidth="1" />
    </svg>
  );
}

/**
 * Sculpted 3D Metallic Burgundy-Gold Wax Seal (irregular organic melted-wax rim!)
 */
function OrganicWaxSeal({ broken, onClick }) {
  return (
    <button
      type="button"
      className={`${styles.waxSealBtn} ${broken ? styles.waxSealBroken : ''}`}
      onClick={onClick}
      aria-label="Break wax seal and open letter"
    >
      <span className={styles.sealSheen} aria-hidden="true" />
      <svg viewBox="0 0 88 88" width="76" height="76" fill="none" aria-hidden="true">
        <defs>
          <radialGradient id="waxBody" cx="34%" cy="30%" r="68%">
            <stop offset="0%" stopColor="#B84B64" />
            <stop offset="48%" stopColor="#8A2B43" />
            <stop offset="100%" stopColor="#4C1324" />
          </radialGradient>
          <radialGradient id="waxRim" cx="50%" cy="50%" r="50%">
            <stop offset="72%" stopColor="#5B192B" stopOpacity="0" />
            <stop offset="100%" stopColor="#2B0914" stopOpacity="0.6" />
          </radialGradient>
          <linearGradient id="crestGold" x1="28" y1="24" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFF0C8" />
            <stop offset="55%" stopColor="#E6BE82" />
            <stop offset="100%" stopColor="#B88446" />
          </linearGradient>
        </defs>

        {/* Irregular organic melted wax rim */}
        <path
          d="M44 7 C52 6 59 10 66 13 C74 16 79 25 80 34 C82 43 81 51 77 59 C73 67 66 74 58 77 C49 80 41 82 32 79 C23 76 15 70 11 61 C7 52 6 43 9 34 C12 24 19 16 28 11 C34 8 38 7 44 7 Z"
          fill="url(#waxBody)"
        />
        <path
          d="M44 7 C52 6 59 10 66 13 C74 16 79 25 80 34 C82 43 81 51 77 59 C73 67 66 74 58 77 C49 80 41 82 32 79 C23 76 15 70 11 61 C7 52 6 43 9 34 C12 24 19 16 28 11 C34 8 38 7 44 7 Z"
          fill="url(#waxRim)"
        />

        {/* Recessed inner ring */}
        <circle cx="44" cy="44" r="26.5" stroke="rgba(42, 8, 18, 0.62)" strokeWidth="2" />
        <circle cx="44" cy="44" r="24.5" stroke="rgba(246, 210, 162, 0.44)" strokeWidth="0.9" />

        {/* Embossed champagne-gold lotus crest */}
        <path d="M44 26 C39 34 38 42 44 53 C50 42 49 34 44 26 Z" fill="url(#crestGold)" />
        <path d="M44 53 C36 48 30 42 28 34 C34 35 40 41 44 53 Z" fill="url(#crestGold)" opacity="0.82" />
        <path d="M44 53 C52 48 58 42 60 34 C54 35 48 41 44 53 Z" fill="url(#crestGold)" opacity="0.82" />
        <path d="M33 56.5 C39 59 49 59 55 56.5" stroke="url(#crestGold)" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </button>
  );
}

export default function LetterScene({
  soundEnabled,
  onEnterGarden,
  onReplayNotification,
  prefersReducedMotion = false,
}) {
  const [phase, setPhase] = useState('sealed');
  const [pageIndex, setPageIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [fastForward, setFastForward] = useState(false);
  const [dissolving, setDissolving] = useState(false);
  const timerRef = useRef(null);
  const pageTimerRef = useRef(null);
  const ambientRef = useRef(null);
  const burstRef = useRef(null);

  const copy = SURPRISE_CONFIG.letter;
  const pages = copy.pages;
  const currentPage = pages[pageIndex];
  const isLastPage = pageIndex === pages.length - 1;

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (pageTimerRef.current !== null) window.clearTimeout(pageTimerRef.current);
    };
  }, []);

  // Subtle ambient golden dust motes & slow drifting rose petal silhouette
  useEffect(() => {
    if (prefersReducedMotion) return undefined;
    const canvas = ambientRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const motes = Array.from({ length: 26 }, (_, i) => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: i % 6 === 0 ? 4.5 : 0.9 + Math.random() * 1.4,
      vx: (Math.random() - 0.5) * 0.14,
      vy: -(0.06 + Math.random() * 0.12),
      rot: Math.random() * Math.PI * 2,
      rotSpd: (Math.random() - 0.5) * 0.015,
      isPetal: i % 6 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let rafId = null;
    const tick = (now) => {
      const t = now * 0.001;
      ctx.clearRect(0, 0, w, h);
      for (const m of motes) {
        m.x += m.vx + Math.sin(t * 0.4 + m.phase) * 0.08;
        m.y += m.vy;
        m.rot += m.rotSpd;
        if (m.y < -14) {
          m.y = h + 14;
          m.x = Math.random() * w;
        }
        if (m.x < -14) m.x = w + 14;
        if (m.x > w + 14) m.x = -14;
        const a = 0.2 + 0.18 * Math.sin(t * 1.1 + m.phase);
        if (m.isPetal) {
          ctx.save();
          ctx.translate(m.x, m.y);
          ctx.rotate(m.rot);
          ctx.fillStyle = `rgba(218, 128, 152, ${(a * 0.55).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, m.r * 1.4, m.r * 0.65, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else {
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.2);
          g.addColorStop(0, `rgba(246, 210, 162, ${a.toFixed(3)})`);
          g.addColorStop(1, 'rgba(246, 210, 162, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r * 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [prefersReducedMotion]);

  // Crisp golden dust burst on wax seal break / parchment dissolve
  useEffect(() => {
    if ((phase !== 'opening' && !dissolving) || prefersReducedMotion) return undefined;
    const canvas = burstRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const ox = w / 2;
    const oy = h / 2;
    const count = dissolving ? 54 : 32;
    const particles = Array.from({ length: count }, () => {
      const a = Math.random() * Math.PI * 2;
      const spd = dissolving ? 1.0 + Math.random() * 3.4 : 0.7 + Math.random() * 2.2;
      return {
        x: ox + (Math.random() - 0.5) * (dissolving ? 180 : 28),
        y: oy + (Math.random() - 0.5) * (dissolving ? 220 : 28),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - (dissolving ? 2.0 : 0.9),
        r: 1.0 + Math.random() * 1.4,
        life: 1.0,
        decay: 0.018 + Math.random() * 0.02,
      };
    });

    let rafId = null;
    const tick = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = false;
      for (const p of particles) {
        if (p.life <= 0) continue;
        alive = true;
        p.x += p.vx;
        p.y += p.vy;
        p.life -= p.decay;
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 2);
        g.addColorStop(0, `rgba(255, 232, 178, ${Math.max(0, p.life).toFixed(3)})`);
        g.addColorStop(1, 'rgba(246, 210, 162, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * 2, 0, Math.PI * 2);
        ctx.fill();
      }
      if (alive) rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [phase, dissolving, prefersReducedMotion]);

  const handleOpenEnvelope = () => {
    if (phase !== 'sealed') return;
    if (soundEnabled) playSealAndOpen();
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate([22, 18, 30]);
    }
    if (prefersReducedMotion) {
      setPhase('open');
      return;
    }
    setPhase('opening');
    timerRef.current = window.setTimeout(() => {
      setPhase('open');
      timerRef.current = null;
    }, 580);
  };

  const handleCloseEnvelope = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (pageTimerRef.current !== null) {
      window.clearTimeout(pageTimerRef.current);
      pageTimerRef.current = null;
    }
    setDissolving(false);
    setLeaving(false);
    setFastForward(false);
    setPageIndex(0);
    setPhase('sealed');
  };

  const handleGoToPage = (nextIdx) => {
    if (nextIdx < 0 || nextIdx >= pages.length || nextIdx === pageIndex || leaving) return;
    if (soundEnabled) playPageTurn(nextIdx > pageIndex ? 1 : -1);
    if (prefersReducedMotion) {
      setPageIndex(nextIdx);
      setFastForward(false);
      return;
    }
    setLeaving(true);
    pageTimerRef.current = window.setTimeout(() => {
      setPageIndex(nextIdx);
      setFastForward(false);
      setLeaving(false);
      pageTimerRef.current = null;
    }, 280);
  };

  const handleSheetClick = (e) => {
    // Allow fast readers to skip the gentle reveal by tapping empty paper space
    if (e.target.closest('button, a')) return;
    if (!fastForward && !leaving) setFastForward(true);
  };

  const handleEnterGarden = () => {
    setDissolving(true);
    timerRef.current = window.setTimeout(() => {
      onEnterGarden();
    }, prefersReducedMotion ? 0 : 280);
  };

  const handleEnvelopeKeyDown = (e) => {
    if (phase === 'sealed' && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      handleOpenEnvelope();
    }
  };

  const isOpened = phase === 'open';
  const isFlapOpen = phase === 'opening' || phase === 'open';

  // Compute staggered editorial reveal timing fresh for the active page
  const headingWords = currentPage.heading.split(/\s+/);
  const accentWords = currentPage.headingAccent.split(/\s+/);
  const allHeadingCount = headingWords.length + accentWords.length;
  const headingStartMs = 140;
  const wordStepMs = 75;
  const bodyStartMs = headingStartMs + allHeadingCount * wordStepMs + 70;
  let sentenceCounter = 0;
  const paragraphSentences = currentPage.paragraphs.map((p) =>
    splitSentences(p).map((sentence) => {
      const delayMs = bodyStartMs + sentenceCounter * 110;
      sentenceCounter += 1;
      return { sentence, delayMs };
    })
  );
  const afterBodyMs = bodyStartMs + sentenceCounter * 110 + 100;
  const signOffDelayMs = currentPage.callout ? afterBodyMs + 160 : afterBodyMs;
  const ctaDelayMs = currentPage.showSignOff ? signOffDelayMs + 1450 : afterBodyMs + 80;

  return (
    <div className={`${styles.scene} ${dissolving ? styles.sceneDissolving : ''}`}>
      <div className={styles.deskBackdrop} aria-hidden="true" />
      <div className={styles.linenGrain} aria-hidden="true" />
      <div className={styles.candleGlowLeft} aria-hidden="true" />
      <div className={styles.candleGlowRight} aria-hidden="true" />
      <CornerSprig className={styles.sprigTopLeft} />
      <CornerSprig className={styles.sprigBottomRight} />
      <canvas ref={ambientRef} className={styles.ambientCanvas} aria-hidden="true" />
      <canvas ref={burstRef} className={styles.dustCanvas} aria-hidden="true" />

      <div className={styles.centerColumn}>
        {phase === 'sealed' && <p className={styles.whisperTop}>{copy.envelopeLabel}</p>}

        {/* Phase A — Luxury Tactile Cotton Closed Envelope */}
        {!isOpened && (
          <div
            className={styles.envelopeStage}
            role="button"
            tabIndex={0}
            onClick={handleOpenEnvelope}
            onKeyDown={handleEnvelopeKeyDown}
            aria-label="Tap the seal to open your letter"
          >
            <div className={styles.envelopeShadow} aria-hidden="true" />
            <div className={styles.envelope}>
              <div className={styles.envelopeInner} />
              <div className={`${styles.cardTeaser} ${isFlapOpen ? styles.cardTeaserRise : ''}`} />

              <div className={styles.flapLeft} aria-hidden="true" />
              <div className={styles.flapRight} aria-hidden="true" />
              <div className={styles.flapBottom} aria-hidden="true" />

              {/* Whisper-thin 1px V-fold crease highlights & soft shadows */}
              <svg className={styles.foldCreases} viewBox="0 0 100 68" preserveAspectRatio="none" aria-hidden="true">
                <line x1="0" y1="68" x2="50" y2="33" stroke="rgba(96, 62, 42, 0.14)" strokeWidth="0.35" />
                <line x1="100" y1="68" x2="50" y2="33" stroke="rgba(96, 62, 42, 0.14)" strokeWidth="0.35" />
                <line x1="0" y1="0" x2="50" y2="36" stroke="rgba(255, 252, 246, 0.55)" strokeWidth="0.35" />
                <line x1="100" y1="0" x2="50" y2="36" stroke="rgba(255, 252, 246, 0.55)" strokeWidth="0.35" />
              </svg>

              <span className={styles.goldFoilFrame} aria-hidden="true" />
              <VintageStamp />

              <div className={`${styles.flapTopWrap} ${isFlapOpen ? styles.flapTopOpen : ''}`}>
                <div className={styles.flapTop} />
              </div>

              <OrganicWaxSeal
                broken={isFlapOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  handleOpenEnvelope();
                }}
              />
            </div>
          </div>
        )}

        {/* Phase B — Opened Letter Pocket & 3-Page Zero-Scrollbar Parchment Sheet */}
        {isOpened && (
          <div className={styles.openedUnit}>
            <div className={styles.openEnvBack} aria-hidden="true">
              <div className={styles.openEnvFlapBehind} />
            </div>

            <article
              className={styles.letterSheet}
              aria-label={`New Year 2027 letter, page ${pageIndex + 1} of ${pages.length}`}
              onClick={handleSheetClick}
            >
              <div className={styles.letterDoubleBorder} aria-hidden="true" />
              <PressedLeafWatermark />

              <div
                key={pageIndex}
                className={`${styles.pageContent} ${leaving ? styles.pageLeaving : ''} ${
                  fastForward ? styles.fastForward : ''
                }`}
              >
                <p className={styles.letterEyebrow}>{currentPage.eyebrow}</p>
                <div className={styles.topRuleDraw} aria-hidden="true" />

                <h1 className={styles.letterHeading}>
                  <span className={styles.headingLine}>
                    {headingWords.map((word, idx) => (
                      <span key={`h-${idx}`} className={styles.wordMask}>
                        <span
                          className={styles.wordInner}
                          style={{ '--d': `${headingStartMs + idx * wordStepMs}ms` }}
                        >
                          {word}
                        </span>
                      </span>
                    ))}
                  </span>
                  <span
                    className={`${styles.headingLine} ${
                      currentPage.accentIsDisplay ? styles.headingDisplay : styles.headingAccent
                    }`}
                  >
                    {accentWords.map((word, idx) => (
                      <span key={`a-${idx}`} className={styles.wordMask}>
                        <span
                          className={styles.wordInner}
                          style={{
                            '--d': `${headingStartMs + (headingWords.length + idx) * wordStepMs}ms`,
                          }}
                        >
                          {word}
                        </span>
                      </span>
                    ))}
                  </span>
                </h1>

                <div className={styles.letterBody}>
                  {paragraphSentences.map((sentences, pIdx) => (
                    <p key={pIdx} className={styles.letterParagraph}>
                      {sentences.map((item, sIdx) => (
                        <React.Fragment key={sIdx}>
                          <span
                            className={styles.inkSentence}
                            style={{ '--d': `${item.delayMs}ms` }}
                          >
                            {item.sentence}
                          </span>
                          {sIdx < sentences.length - 1 ? ' ' : ''}
                        </React.Fragment>
                      ))}
                    </p>
                  ))}
                </div>

                {currentPage.callout && (
                  <>
                    <div
                      className={styles.letterDivider}
                      style={{ '--d': `${afterBodyMs - 40}ms` }}
                      aria-hidden="true"
                    />
                    <blockquote
                      className={styles.letterQuote}
                      style={{ '--d': `${afterBodyMs}ms` }}
                    >
                      “{currentPage.callout}”
                    </blockquote>
                  </>
                )}

                {currentPage.showSignOff && (
                  <div
                    className={styles.signOffBlock}
                    style={{ '--d': `${signOffDelayMs}ms` }}
                  >
                    <p className={styles.signOffLabel}>{copy.signOffLabel}</p>
                    <p
                      className={styles.letterSignOff}
                      style={{ '--d': `${signOffDelayMs + 120}ms` }}
                    >
                      {copy.signOff}
                    </p>
                    <svg
                      className={styles.signFlourish}
                      viewBox="0 0 148 14"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        className={styles.signFlourishPath}
                        d="M6 9 C42 2, 102 12, 142 5"
                        stroke="#C8A068"
                        strokeWidth="1.4"
                        strokeLinecap="round"
                        style={{ '--d': `${signOffDelayMs + 1150}ms` }}
                      />
                    </svg>
                  </div>
                )}
              </div>

              {/* Persistent Zero-Clip Footer Nav inside Parchment */}
              <div className={styles.pageFooter}>
                <div className={styles.footerSideLeft}>
                  {pageIndex > 0 ? (
                    <button
                      type="button"
                      className={styles.pageBackBtn}
                      onClick={() => handleGoToPage(pageIndex - 1)}
                    >
                      <ArrowLeft size={13} strokeWidth={1.6} aria-hidden="true" />
                      <span>Back</span>
                    </button>
                  ) : (
                    <span className={styles.footerSpacer} aria-hidden="true" />
                  )}
                </div>

                <div className={styles.pageDots} role="tablist" aria-label="Letter pages">
                  {pages.map((p, idx) => (
                    <button
                      key={p.eyebrow}
                      type="button"
                      role="tab"
                      aria-selected={idx === pageIndex}
                      aria-label={`Read page ${idx + 1} of ${pages.length}`}
                      className={`${styles.pageDot} ${idx === pageIndex ? styles.pageDotActive : ''}`}
                      onClick={() => handleGoToPage(idx)}
                    />
                  ))}
                </div>

                <div className={styles.footerSideRight}>
                  {isLastPage ? (
                    <button
                      type="button"
                      className={styles.gardenBtn}
                      style={{ '--d': `${ctaDelayMs}ms` }}
                      onClick={handleEnterGarden}
                    >
                      <span className={styles.btnText}>
                        <span>{copy.cta}</span>
                        <ArrowRight
                          size={14}
                          strokeWidth={1.7}
                          className={styles.btnArrow}
                          aria-hidden="true"
                        />
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.nextPageBtn}
                      onClick={() => handleGoToPage(pageIndex + 1)}
                    >
                      <span>Next Page</span>
                      <ArrowRight
                        size={13}
                        strokeWidth={1.6}
                        className={styles.btnArrow}
                        aria-hidden="true"
                      />
                    </button>
                  )}
                </div>
              </div>
            </article>

            <div className={styles.openEnvFront} aria-hidden="true" />
          </div>
        )}

        <div className={styles.bottomLinks}>
          {phase === 'sealed' && <p className={styles.tapHint}>{copy.envelopeHint}</p>}
          <div className={styles.actionLinks}>
            {isOpened && (
              <button type="button" className={styles.quietLink} onClick={handleCloseEnvelope}>
                {copy.closeLabel}
              </button>
            )}
            <button type="button" className={styles.quietLink} onClick={onReplayNotification}>
              {copy.replayLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
