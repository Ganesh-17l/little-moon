import React, { useState } from 'react';
import { Plus, MessageSquare, Trash2, Edit2, Check, X } from 'lucide-react';
import LiquidGlassButton from '../LiquidGlassButton/LiquidGlassButton';
import styles from './ConversationDrawer.module.css';

export default function ConversationDrawer({
  isOpen,
  onClose,
  conversations = [],
  activeId,
  onSelectConversation,
  onNewConversation,
  onRenameConversation,
  onDeleteConversation,
}) {
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  if (!isOpen) return null;

  const handleStartRename = (e, conv) => {
    e.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
  };

  const handleSaveRename = (e, convId) => {
    e.stopPropagation();
    if (editTitle.trim()) {
      onRenameConversation(convId, editTitle.trim());
    }
    setEditingId(null);
  };

  const handleCancelRename = (e) => {
    e.stopPropagation();
    setEditingId(null);
  };

  const handleDelete = (e, convId) => {
    e.stopPropagation();
    if (window.confirm('Delete this conversation history with Brother?')) {
      onDeleteConversation(convId);
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  return (
    <div className={styles.backdrop} onClick={onClose} role="dialog" aria-modal="true">
      <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
        {/* Drawer Header */}
        <div className={styles.header}>
          <div className={styles.headerTitleRow}>
            <span className={styles.title}>Conversations</span>
            <LiquidGlassButton
              variant="circle"
              size="xs"
              shader={false}
              onClick={onClose}
              ariaLabel="Close conversation list"
            >
              <X size={16} />
            </LiquidGlassButton>
          </div>
          <LiquidGlassButton
            size="sm"
            fullWidth
            icon={<Plus size={15} />}
            label="New Chat with Brother"
            onClick={() => {
              onNewConversation();
              onClose();
            }}
          />
        </div>

        {/* Conversation List */}
        <div className={styles.listContainer}>
          {conversations.length === 0 ? (
            <div className={styles.emptyState}>
              <MessageSquare size={32} strokeWidth={1.5} color="rgba(14, 92, 173, 0.38)" />
              <p>No past chats yet. Start a fresh conversation with Brother!</p>
            </div>
          ) : (
            conversations.map((conv) => {
              const isActive = conv.id === activeId;
              const isEditing = editingId === conv.id;

              return (
                <div
                  key={conv.id}
                  className={`${styles.convItem} ${isActive ? styles.convItemActive : ''}`}
                  onClick={() => {
                    onSelectConversation(conv.id);
                    onClose();
                  }}
                >
                  <div className={styles.convLeft}>
                    <MessageSquare size={16} className={styles.convIcon} />
                    {isEditing ? (
                      <div className={styles.editRow} onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          className={styles.editInput}
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveRename(e, conv.id);
                            if (e.key === 'Escape') handleCancelRename(e);
                          }}
                          autoFocus
                        />
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={(e) => handleSaveRename(e, conv.id)}
                        >
                          <Check size={14} color="#10B981" />
                        </button>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          onClick={handleCancelRename}
                        >
                          <X size={14} color="#D4193C" />
                        </button>
                      </div>
                    ) : (
                      <div className={styles.convInfo}>
                        <span className={styles.convTitle}>{conv.title}</span>
                        <span className={styles.convMeta}>
                          {formatDate(conv.updatedAt || conv.createdAt)} •{' '}
                          {conv.messages ? conv.messages.length : 0} msgs
                        </span>
                      </div>
                    )}
                  </div>

                  {!isEditing && (
                    <div className={styles.convActions}>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={(e) => handleStartRename(e, conv)}
                        title="Rename"
                        aria-label="Rename conversation"
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={(e) => handleDelete(e, conv.id)}
                        title="Delete"
                        aria-label="Delete conversation"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
