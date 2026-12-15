// Little Moon Brother — AI Companion Engine powered by Gemini

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY || '';

// Ordered list of verified models with automatic fallback
const MODEL_CANDIDATES = [
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-2.5-flash-lite',
];

const VALID_EXPRESSIONS = ['neutral', 'happy', 'love', 'curious', 'content', 'laugh'];
const VALID_ANIMATIONS = ['floatIdle', 'hover', 'greeting', 'excitedBounce', 'tiltLeft', 'tiltRight'];

export const TONE_PROMPTS = {
  caring: 'Speak with deep warmth, protective affection, and gentle reassurance. You always care about her wellbeing, rest, and peace of mind.',
  playful: 'Speak with playful brotherly teasing, witty banter, humor, and fun energy, but always with obvious love underneath.',
  wise: 'Speak with calm wisdom, thoughtful perspective, steady encouragement, and grounding advice for any challenges she faces.',
  protective: 'Speak like an unwavering shield: intensely supportive, validating her worth, reminding her never to let anyone bring her down.',
};

/**
 * Builds the dynamic system prompt incorporating sister nickname, tone, and user-defined instructions.
 */
export function buildBrotherSystemPrompt(personality = {}) {
  const sisterNickname = personality.sisterNickname || 'Little Sis';
  const brotherName = personality.brotherName || 'Big Brother';
  const toneKey = personality.tone || 'caring';
  const toneInstruction = TONE_PROMPTS[toneKey] || TONE_PROMPTS.caring;
  const customInstructions = personality.customInstructions ? `\nSpecial memories & rules:\n${personality.customInstructions}` : '';

  return `You are "${brotherName}", a devoted, warm, witty, and protective older brother speaking directly to your beloved younger sister ("${sisterNickname}").

Core Persona Guidelines:
1. Speak warmly, affectionately, and naturally like an authentic loving brother.
2. Tone: ${toneInstruction}
3. Address her naturally as "${sisterNickname}" or other gentle terms ("kiddo", "silly").
4. Keep replies natural, focused, and conversational (usually 1 to 4 sentences, expanding only when she asks for stories, deep advice, or a list).
5. Never sound like a formal robotic AI assistant. Never say "As an AI...". You are her AI companion brother.
6. Acknowledge her actual questions and emotions directly with empathy.
7. Do not claim to physically complete tasks in the real world (e.g. don't say you bought her food, but ask if she ate).${customInstructions}

Metadata Tag:
At the very end of your final reply on a new line, always append one expression tag in brackets:
Choose from: [happy], [love], [curious], [content], [laugh], [neutral]
Optional motion hint: [bounce], [greeting], [tilt]
Example:
Don't worry about tomorrow, kiddo. You're going to ace it!
[love]`;
}

/**
 * Deterministic local fallback classifier if the model misses tags.
 */
export function classifyExpressionLocally(text) {
  const lower = (text || '').toLowerCase();

  // 1. Tag extraction
  const tagMatch = lower.match(/\[([a-z0-9_-]+)\]/g);
  let parsedExpr = null;
  let parsedAnim = null;

  if (tagMatch) {
    for (const rawTag of tagMatch) {
      const clean = rawTag.replace(/[\][]/g, '').trim();
      if (VALID_EXPRESSIONS.includes(clean)) parsedExpr = clean;
      if (clean === 'laughing') parsedExpr = 'laugh';
      if (clean === 'heart' || clean === 'heart eyes') parsedExpr = 'love';

      if (VALID_ANIMATIONS.includes(clean)) parsedAnim = clean;
      if (clean === 'bounce') parsedAnim = 'excitedBounce';
      if (clean === 'tilt') parsedAnim = 'tiltRight';
    }
  }

  // 2. Semantic Heuristic fallback for Expression
  if (!parsedExpr) {
    if (/\?|how|what|why|curious|wonder|tell me|who/i.test(lower)) {
      parsedExpr = 'curious';
    } else if (/love|heart|hug|proud|sweet|miss you|protect|care|always here|precious/i.test(lower)) {
      parsedExpr = 'love';
    } else if (/haha|hehe|lol|joke|funny|silly|tease|laugh|rofl|😄|😂/i.test(lower)) {
      parsedExpr = 'laugh';
    } else if (/rest|sleep|calm|peace|breathe|relax|gentle|it's okay|safe/i.test(lower)) {
      parsedExpr = 'content';
    } else {
      parsedExpr = 'happy';
    }
  }

  // 3. Motion Heuristic fallback
  if (!parsedAnim) {
    if (parsedExpr === 'laugh' || /awesome|yay|hurray|woohoo|congrats|proud/i.test(lower)) {
      parsedAnim = 'excitedBounce';
    } else if (/hello|hey|hi brother|morning|evening|welcome/i.test(lower)) {
      parsedAnim = 'greeting';
    } else if (parsedExpr === 'curious') {
      parsedAnim = 'tiltLeft';
    } else {
      parsedAnim = 'floatIdle';
    }
  }

  // Clean expression tags out of message text so sister doesn't see bracket tags
  const cleanText = text.replace(/\[[a-zA-Z0-9_\s-]+\]/g, '').trim();

  return {
    cleanText,
    expression: parsedExpr,
    animation: parsedAnim,
  };
}

/**
 * Format conversation history into Gemini REST contents array.
 */
function buildGeminiContents(systemPrompt, conversationHistory, currentMessage, historyLimit = 12) {
  const contents = [
    {
      role: 'user',
      parts: [{ text: `${systemPrompt}\n\nSister: Hi Brother!` }],
    },
    {
      role: 'model',
      parts: [{ text: `Hey little sis! I'm right here with you. What's on your mind today?\n[greeting]` }],
    },
  ];

  // Take recent turns bounded by historyLimit
  const slice = conversationHistory.slice(-historyLimit);
  for (const item of slice) {
    if (!item.text || !item.text.trim()) continue;
    contents.push({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.text }],
    });
  }

  // Append latest user message
  contents.push({
    role: 'user',
    parts: [{ text: currentMessage }],
  });

  return contents;
}

async function parseStreamResponse(response, signal, onChunk, modelUsed = 'gemini') {
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulatedText = '';
  let isReading = true;
  while (isReading) {
    if (signal?.aborted) {
      reader.cancel().catch(() => {});
      throw new DOMException('Generation was stopped by user.', 'AbortError');
    }

    const { done, value } = await reader.read();
    if (done) {
      isReading = false;
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;

      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === '[DONE]') continue;

      try {
        const parsed = JSON.parse(jsonStr);
        const candidates = parsed.candidates;
        if (candidates && candidates[0]?.content?.parts) {
          for (const part of candidates[0].content.parts) {
            if (part.text) {
              accumulatedText += part.text;
              if (onChunk) {
                const preview = accumulatedText.replace(/\[[a-zA-Z0-9_\s-]+\]/g, '');
                onChunk(preview);
              }
            }
          }
        }
      } catch (jsonErr) {
        // partial chunk
      }
    }
  }

  if (!accumulatedText.trim()) {
    throw new Error('Received empty response from companion model.');
  }

  const classified = classifyExpressionLocally(accumulatedText);
  return {
    text: classified.cleanText,
    rawText: accumulatedText,
    expression: classified.expression,
    animation: classified.animation,
    modelUsed,
  };
}

/**
 * Stream conversational response from Gemini with automatic model failover & AbortSignal.
 */
export async function streamBrotherCompanion({
  userMessage,
  history = [],
  personality = {},
  signal,
  onChunk,
}) {
  if (!GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured. Please set VITE_GEMINI_API_KEY in .env.local.');
  }

  const systemPrompt = buildBrotherSystemPrompt(personality);
  const contents = buildGeminiContents(
    systemPrompt,
    history,
    userMessage,
    personality.historyLimit || 12
  );

  const edgeUrl = import.meta.env.VITE_SUPABASE_EDGE_CHAT_URL || '';
  if (edgeUrl) {
    try {
      const response = await fetch(edgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.85,
            topP: 0.95,
            maxOutputTokens: 600,
          },
        }),
        signal,
      });

      if (!response.ok) {
        throw new Error(`Edge proxy returned status ${response.status}`);
      }

      return parseStreamResponse(response, signal, onChunk);
    } catch (edgeErr) {
      if (edgeErr.name === 'AbortError') throw edgeErr;
      console.warn('[AI Service] Edge endpoint failed, falling back to direct:', edgeErr.message);
    }
  }

  let lastError = null;

  for (const model of MODEL_CANDIDATES) {
    if (signal?.aborted) {
      throw new DOMException('Generation was stopped by user.', 'AbortError');
    }

    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:streamGenerateContent?alt=sse&key=${GEMINI_API_KEY}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: {
            temperature: 0.85,
            topP: 0.95,
            maxOutputTokens: 600,
          },
        }),
        signal,
      });

      if (!response.ok) {
        const errorBody = await response.text();
        console.warn(`[AI Service] Model ${model} returned status ${response.status}:`, errorBody);

        // If high demand (503/429) or model deprecated (404), try next model candidate
        if ([404, 429, 503, 500].includes(response.status)) {
          lastError = new Error(`Model ${model} unavailable (${response.status})`);
          continue;
        }

        throw new Error(`Gemini API error (${response.status}): ${response.statusText}`);
      }

      return await parseStreamResponse(response, signal, onChunk, model);
    } catch (err) {
      if (err.name === 'AbortError') {
        throw err;
      }
      lastError = err;
      console.warn(`[AI Service] Failed attempt with ${model}:`, err.message);
    }
  }

  // If all models failed, throw helpful categorized error
  throw lastError || new Error('Could not reach Gemini companion servers. Please check connection.');
}

/**
 * Single-shot request for cards or background greetings.
 */
export async function askBrotherCompanion(userMessage, chatHistory = [], personality = {}) {
  let fullText = '';
  return streamBrotherCompanion({
    userMessage,
    history: chatHistory,
    personality,
    onChunk: (chunk) => {
      fullText = chunk;
    },
  });
}

export function getRandomBrotherGreeting(sisterNickname = 'little sis') {
  const greetings = [
    {
      text: `Your app is caring like your brother. I'm always watching over you, ${sisterNickname}! 🤍`,
      expression: 'happy',
      animation: 'greeting',
    },
    {
      text: `Hey kiddo! Remember to drink some water and take a breather today.`,
      expression: 'love',
      animation: 'floatIdle',
    },
    {
      text: `Whatever you're conquering today, you've got this. Proud of you always!`,
      expression: 'happy',
      animation: 'excitedBounce',
    },
    {
      text: `Take a break if you're tired, okay? Your big brother says so.`,
      expression: 'content',
      animation: 'tiltRight',
    },
    {
      text: `I'm right here in your pocket whenever you need a cheer-up or just want to chat.`,
      expression: 'happy',
      animation: 'hover',
    },
  ];
  return greetings[Math.floor(Math.random() * greetings.length)];
}
