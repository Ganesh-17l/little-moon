import React, { useState } from 'react';
import { Copy, Check, RotateCw, AlertCircle, Edit2, X, Send, Download } from 'lucide-react';
import MarkdownRenderer from './MarkdownRenderer';
import CompanionAvatar from '../Companion3D/CompanionAvatar';
import styles from './MessageBubble.module.css';

export default function MessageBubble({
  message,
  sisterName = 'Little Sis',
  onRetry,
  onRegenerate,
  onEdit,
  isLastAssistant = false,
  isStreaming = false,
}) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(message.text || '');

  const isUser = message.role === 'user';
  const isError = message.status === 'error';
  const isThinking = !isUser && isStreaming && (!message.text || !message.text.trim());

  const handleCopy = () => {
    if (!message.text) return;
    navigator.clipboard.writeText(message.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (!editText.trim()) return;
    setIsEditing(false);
    if (onEdit) {
      onEdit(message.id, editText.trim());
    }
  };

  const handleCancelEdit = () => {
    setEditText(message.text || '');
    setIsEditing(false);
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div
      className={`${styles.messageRow} ${
        isUser ? styles.userRow : styles.assistantRow
      }`}
    >
      {/* 3D Companion Avatar beside Assistant Messages */}
      {!isUser && (
        <div className={styles.avatarGutter}>
          <CompanionAvatar
            size="sm"
            expression={message.expression || 'neutral'}
          />
        </div>
      )}

      <div className={styles.bubbleContainer}>
        {/* Message Bubble Body */}
        <div
          className={`${styles.bubbleBody} ${
            isUser ? styles.userBubble : styles.assistantBubble
          } ${isError ? styles.errorBubble : ''} ${
            isThinking ? styles.thinkingBubble : ''
          }`}
        >
          {isError ? (
            <div className={styles.errorContent}>
              <AlertCircle size={16} className={styles.errorIcon} />
              <div className={styles.errorText}>
                <p>{message.text || 'Failed to receive reply. Please try again.'}</p>
                {onRetry && (
                  <button
                    type="button"
                    className={styles.retryBtn}
                    onClick={() => onRetry(message)}
                  >
                    <RotateCw size={13} />
                    <span>Retry</span>
                  </button>
                )}
              </div>
            </div>
          ) : isThinking ? (
            /* Animated Thinking Indicator */
            <div className={styles.thinkingContainer} role="status" aria-label="Thinking">
              <span className={styles.thinkingLabel}>Brother is thinking</span>
              <div className={styles.thinkingDots}>
                <span className={styles.dot} />
                <span className={styles.dot} />
                <span className={styles.dot} />
              </div>
            </div>
          ) : isEditing ? (
            /* Inline User Message Editor */
            <form onSubmit={handleSaveEdit} className={styles.editForm}>
              <textarea
                className={styles.editTextarea}
                value={editText}
                onChange={(e) => setEditText(e.target.value)}
                rows={2}
                autoFocus
              />
              <div className={styles.editActions}>
                <button
                  type="button"
                  className={styles.editCancelBtn}
                  onClick={handleCancelEdit}
                >
                  <X size={13} />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  className={styles.editSaveBtn}
                  disabled={!editText.trim()}
                >
                  <Send size={13} />
                  <span>Save & Send</span>
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Optional Message Image Attachment (e.g. design cards) */}
              {message.imageUrl && (
                <div className={styles.messageImageWrapper}>
                  <img
                    src={message.imageUrl}
                    alt="Assistant visual share"
                    className={styles.messageImage}
                  />
                  <a
                    href={message.imageUrl}
                    download="companion_share.png"
                    className={styles.imageDownloadBtn}
                    title="Download image"
                  >
                    <Download size={15} />
                  </a>
                </div>
              )}

              <MarkdownRenderer content={message.text} />
              {isStreaming && <span className={styles.streamingCursor} />}
            </>
          )}
        </div>

        {/* Action Controls & Timestamp */}
        {!isError && !isThinking && (
          <div className={styles.bubbleActions}>
            {message.createdAt && (
              <span className={styles.timestamp}>{formatTime(message.createdAt)}</span>
            )}

            <button
              type="button"
              className={styles.actionBtn}
              onClick={handleCopy}
              title="Copy message"
              aria-label="Copy message"
            >
              {copied ? <Check size={11} color="#10B981" /> : <Copy size={11} />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {isUser && onEdit && !isEditing && (
              <button
                type="button"
                className={styles.actionBtn}
                onClick={() => setIsEditing(true)}
                title="Edit and resend"
                aria-label="Edit message"
              >
                <Edit2 size={11} />
                <span>Edit</span>
              </button>
            )}

            {!isUser && isLastAssistant && !isStreaming && onRegenerate && (
              <button
                type="button"
                className={styles.actionBtn}
                onClick={onRegenerate}
                title="Regenerate brother response"
                aria-label="Regenerate response"
              >
                <RotateCw size={11} />
                <span>Regenerate</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
