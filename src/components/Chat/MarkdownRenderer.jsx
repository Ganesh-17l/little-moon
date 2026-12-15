import React, { useState } from 'react';
import { Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import styles from './MarkdownRenderer.module.css';

function CodeBlock({ lang, code }) {
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const lines = code.trim().split('\n');
  const isLong = lines.length > 12;

  const handleCopy = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={styles.codeBlockWrapper}>
      <div className={styles.codeBlockHeader}>
        <span className={styles.codeBlockLang}>{lang || 'code'}</span>
        <div className={styles.codeHeaderActions}>
          {isLong && (
            <button
              type="button"
              className={styles.codeActionBtn}
              onClick={() => setIsExpanded(!isExpanded)}
              aria-label={isExpanded ? 'Collapse code' : 'Expand code'}
            >
              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              <span>{isExpanded ? 'Collapse' : 'Expand'}</span>
            </button>
          )}
          <button
            type="button"
            className={styles.codeActionBtn}
            onClick={handleCopy}
            aria-label="Copy code"
          >
            {copied ? <Check size={12} color="#10B981" /> : <Copy size={12} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>
        </div>
      </div>
      <pre
        className={`${styles.codeBlock} ${isLong && !isExpanded ? styles.codeBlockCollapsed : ''}`}
      >
        <code>{code}</code>
      </pre>
      {isLong && !isExpanded && (
        <div
          className={styles.expandFade}
          onClick={() => setIsExpanded(true)}
          role="button"
          tabIndex={0}
        >
          <span>Show all {lines.length} lines</span>
        </div>
      )}
    </div>
  );
}

/**
 * Lightweight, safe markdown formatter for paragraphs, lists, bold, italics, code blocks, and links.
 */
export default function MarkdownRenderer({ content = '' }) {
  if (!content) return null;

  // Split text by code blocks
  const codeBlockRegex = /```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g;
  const elements = [];
  let lastIndex = 0;
  let match;

  while ((match = codeBlockRegex.exec(content)) !== null) {
    const textBefore = content.substring(lastIndex, match.index);
    if (textBefore) {
      elements.push(renderTextBlocks(textBefore, `tb_${lastIndex}`));
    }
    const lang = match[1] || 'code';
    const code = match[2];
    elements.push(
      <CodeBlock key={`code_${match.index}`} lang={lang} code={code} />
    );
    lastIndex = codeBlockRegex.lastIndex;
  }

  const remaining = content.substring(lastIndex);
  if (remaining) {
    elements.push(renderTextBlocks(remaining, `tb_${lastIndex}`));
  }

  return <div className={styles.markdownContainer}>{elements}</div>;
}

function renderTextBlocks(rawText, keyPrefix) {
  const paragraphs = rawText.split(/\n\s*\n/);
  return (
    <React.Fragment key={keyPrefix}>
      {paragraphs.map((p, idx) => {
        const trimmed = p.trim();
        if (!trimmed) return null;

        // Check if paragraph is an unordered list
        const lines = trimmed.split('\n');
        const isBulletList = lines.every((line) => /^[-*•]\s+/.test(line.trim()));
        if (isBulletList) {
          return (
            <ul key={`${keyPrefix}_ul_${idx}`} className={styles.bulletList}>
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{formatInline(l.trim().replace(/^[-*•]\s+/, ''))}</li>
              ))}
            </ul>
          );
        }

        // Check if paragraph is an ordered list
        const isNumberedList = lines.every((line) => /^\d+\.\s+/.test(line.trim()));
        if (isNumberedList) {
          return (
            <ol key={`${keyPrefix}_ol_${idx}`} className={styles.numberedList}>
              {lines.map((l, lIdx) => (
                <li key={lIdx}>{formatInline(l.trim().replace(/^\d+\.\s+/, ''))}</li>
              ))}
            </ol>
          );
        }

        return (
          <p key={`${keyPrefix}_p_${idx}`} className={styles.paragraph}>
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {lIdx > 0 && <br />}
                {formatInline(line)}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </React.Fragment>
  );
}

function formatInline(text) {
  const parts = [];
  let remaining = text;
  let keyCounter = 0;

  // Regex to match inline patterns: **bold**, *italic*, `code`, [link](url)
  const inlineRegex = /(\*\*([^*]+)\*\*)|(\*([^*]+)\*)|(`([^`]+)`)|(\[([^\]]+)\]\(([^)]+)\))/;

  while (remaining) {
    const match = remaining.match(inlineRegex);
    if (!match) {
      parts.push(remaining);
      break;
    }

    const matchIndex = match.index;
    if (matchIndex > 0) {
      parts.push(remaining.substring(0, matchIndex));
    }

    if (match[1]) {
      // Bold
      parts.push(<strong key={keyCounter++} className={styles.bold}>{match[2]}</strong>);
    } else if (match[3]) {
      // Italic
      parts.push(<em key={keyCounter++} className={styles.italic}>{match[4]}</em>);
    } else if (match[5]) {
      // Inline code
      parts.push(<code key={keyCounter++} className={styles.inlineCode}>{match[6]}</code>);
    } else if (match[7]) {
      // Link
      parts.push(
        <a
          key={keyCounter++}
          href={match[9]}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.link}
        >
          {match[8]}
        </a>
      );
    }

    remaining = remaining.substring(matchIndex + match[0].length);
  }

  return parts;
}
