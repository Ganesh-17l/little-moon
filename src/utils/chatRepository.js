// Conversation persistence repository for Little Moon AI Companion

const STORAGE_PREFIX = 'little_moon_chat_';

function getStorageKey(userId) {
  const safeId = userId || 'anonymous';
  return `${STORAGE_PREFIX}${safeId}_conversations_v1`;
}

function getActiveConvKey(userId) {
  const safeId = userId || 'anonymous';
  return `${STORAGE_PREFIX}${safeId}_active_id_v1`;
}

export const chatRepository = {
  /**
   * Load all conversations for a user
   */
  getConversations(userId) {
    try {
      const raw = localStorage.getItem(getStorageKey(userId));
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) {
      console.warn('Error reading conversations:', e);
      return [];
    }
  },

  /**
   * Save all conversations
   */
  saveConversations(userId, conversations) {
    try {
      localStorage.setItem(getStorageKey(userId), JSON.stringify(conversations));
    } catch (e) {
      console.warn('Error saving conversations:', e);
    }
  },

  /**
   * Get active conversation ID
   */
  getActiveConversationId(userId) {
    return localStorage.getItem(getActiveConvKey(userId)) || null;
  },

  /**
   * Set active conversation ID
   */
  setActiveConversationId(userId, convId) {
    if (convId) {
      localStorage.setItem(getActiveConvKey(userId), convId);
    } else {
      localStorage.removeItem(getActiveConvKey(userId));
    }
  },

  /**
   * Create a new conversation
   */
  createConversation(userId, initialTitle = 'New Chat with Brother') {
    const conversations = this.getConversations(userId);
    const newConv = {
      id: `conv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: initialTitle,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    const updated = [newConv, ...conversations];
    this.saveConversations(userId, updated);
    this.setActiveConversationId(userId, newConv.id);
    return newConv;
  },

  /**
   * Get single conversation by ID
   */
  getConversation(userId, convId) {
    const list = this.getConversations(userId);
    return list.find((c) => c.id === convId) || null;
  },

  /**
   * Add a message to a conversation
   */
  addMessage(userId, convId, message) {
    const list = this.getConversations(userId);
    const convIndex = list.findIndex((c) => c.id === convId);
    if (convIndex === -1) return null;

    const conv = list[convIndex];
    const newMsg = {
      id: message.id || `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      role: message.role || 'user',
      text: message.text || '',
      createdAt: message.createdAt || new Date().toISOString(),
      expression: message.expression || null,
      animation: message.animation || null,
      status: message.status || 'sent',
    };

    // Auto-update title if it's the first user message and title was default
    let updatedTitle = conv.title;
    if (conv.messages.length === 0 && message.role === 'user') {
      const summary = message.text.slice(0, 30).trim();
      updatedTitle = summary.length < message.text.length ? `${summary}…` : summary;
    }

    const updatedConv = {
      ...conv,
      title: updatedTitle,
      updatedAt: new Date().toISOString(),
      messages: [...conv.messages, newMsg],
    };

    list[convIndex] = updatedConv;
    this.saveConversations(userId, list);
    return updatedConv;
  },

  /**
   * Update the latest message (useful for streaming chunks or status updates)
   */
  updateLastMessage(userId, convId, updates) {
    const list = this.getConversations(userId);
    const conv = list.find((c) => c.id === convId);
    if (!conv || conv.messages.length === 0) return null;

    const lastIdx = conv.messages.length - 1;
    conv.messages[lastIdx] = {
      ...conv.messages[lastIdx],
      ...updates,
    };
    conv.updatedAt = new Date().toISOString();
    this.saveConversations(userId, list);
    return conv;
  },

  /**
   * Rename a conversation
   */
  renameConversation(userId, convId, newTitle) {
    const list = this.getConversations(userId);
    const conv = list.find((c) => c.id === convId);
    if (!conv) return false;

    conv.title = (newTitle || 'Chat').trim();
    conv.updatedAt = new Date().toISOString();
    this.saveConversations(userId, list);
    return true;
  },

  /**
   * Delete a conversation
   */
  deleteConversation(userId, convId) {
    const list = this.getConversations(userId);
    const filtered = list.filter((c) => c.id !== convId);
    this.saveConversations(userId, filtered);

    // If active conversation was deleted, pick the next one or null
    const activeId = this.getActiveConversationId(userId);
    if (activeId === convId) {
      const nextId = filtered.length > 0 ? filtered[0].id : null;
      this.setActiveConversationId(userId, nextId);
    }
    return filtered;
  },

  /**
   * Clear all conversations for a user
   */
  clearAll(userId) {
    try {
      localStorage.removeItem(getStorageKey(userId));
      localStorage.removeItem(getActiveConvKey(userId));
    } catch (e) {
      console.warn('Error clearing conversations:', e);
    }
  },
};
