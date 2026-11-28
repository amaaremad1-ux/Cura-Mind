/**
 * AI service interface (#1).
 *
 * The UI never talks to a model directly — it calls runAssistant(), which
 * delegates to the ACTIVE PROVIDER. Providers are plain objects:
 *
 *   { id, label, description, answer(question, snapshot, opts) -> Promise<{blocks}> }
 *
 * Shipped providers:
 *   - 'local-grounded' (default): deterministic retrieval over the grounding
 *     snapshot. Real, transparent, offline. NOT an LLM.
 *   - 'gpt-4o': OpenAI GPT-4o adapter; requires a session key and explicit
 *     per-request consent. It receives only the question and attached image.
 *   - 'remote': a stub created by createRemoteProvider().
 */
import { answerQuestion, SUGGESTED_QUESTIONS } from './localAssistant.js';
import {
  searchKnowledgeBase,
  kbReferenceText,
  detectLanguage,
  KB_META,
} from '../data/medicalKnowledgeBase.js';

const providers = new Map();
let activeId = 'local-grounded';
const AI_REQUEST_TIMEOUT_MS = 30_000;
const AI_MAX_RETRIES = 2;

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function validateBlocks(result) {
  if (!result || !Array.isArray(result.blocks) || result.blocks.length === 0) {
    throw new Error('The AI provider returned an empty or unsupported response.');
  }
  const validBlocks = result.blocks.every(
    (block) => block && typeof block === 'object'
      && typeof block.kind === 'string'
      && (block.kind !== 'text' || typeof block.text === 'string'),
  );
  if (!validBlocks) {
    throw new Error('The AI provider returned malformed result blocks.');
  }
  return result;
}

async function executeWithRetry(operation, { maxRetries = AI_MAX_RETRIES } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return validateBlocks(await operation(attempt));
    } catch (error) {
      lastError = error;
      const status = Number(error?.status);
      const retryable =
        error?.name === 'AbortError'
        || error?.code === 'network'
        || status === 429
        || (status >= 500 && status <= 599);
      if (!retryable || attempt >= maxRetries) throw error;
      await delay(250 * (2 ** attempt));
    }
  }
  throw lastError;
}

async function timedFetch(url, options, timeoutMs = AI_REQUEST_TIMEOUT_MS) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    return await fetch(url, {
      ...options,
      ...(controller ? { signal: controller.signal } : {}),
    });
  } catch (error) {
    if (controller && error?.name === 'AbortError') {
      const timeoutError = new Error('The AI request timed out. Please retry.');
      timeoutError.name = 'AbortError';
      throw timeoutError;
    }
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

// =============== LOCAL GROUNDED ===============
providers.set('local-grounded', {
  id: 'local-grounded',
  label: 'Local grounded assistant',
  description:
    'Deterministic retrieval over application data. Offline and transparent — not a large language model.',
  async answer(question, snapshot, opts = {}) {
    await new Promise((r) => setTimeout(r, 350));
    return answerQuestion(question, snapshot, opts);
  },
});

// =============== GPT-4o PROVIDER (with Vision) ===============
providers.set('gpt-4o', {
  id: 'gpt-4o',
  label: 'OpenAI GPT-4o (external, not clinically validated)',
  description:
    'Direct external adapter. Requires a session-only key and per-request consent; sends the question and optional image to OpenAI, not the saved patient snapshot.',
  configured: false,
  async answer(question, _snapshot, opts = {}) {
    if (opts.allowExternalProcessing !== true) {
      throw new Error('Explicit consent is required before sending this request to an external AI provider.');
    }

    const apiKey = String(opts.apiKey ?? '').trim();

    if (!apiKey) {
      throw new Error(
        'No OpenAI key is configured for this session. Use the local grounded assistant or enter a user-owned key.',
      );
    }

    // Ground the model in the app's local medical knowledge base and force a
    // structured, disclaimer-carrying action plan in the user's language.
    const lang = detectLanguage(question);
    const references = kbReferenceText(searchKnowledgeBase(question, { limit: 2 }), lang);

    const systemPrompt = `You are an expert medical assistant inside a clinical research prototype dashboard.

GROUNDED REFERENCES from the app's local medical knowledge base (${KB_META.title}):
${references}

IMPORTANT RULES:
- Base your advice on the grounded references above and do not contradict them. If they contain no matching entry, say so explicitly and give only general safety guidance and red flags.
- ${KB_META.scopeNote}
- You are NOT a doctor and this is NOT a diagnosis. Never state a diagnosis as fact; use hedged language ("possible", "may indicate", "consider").
- Provide a DETAILED MEDICAL ACTION PLAN with these sections, in order:
  1) Visual description & severity assessment — ONLY if an image is attached; otherwise state that no image was provided. Describe what is visible (colour, size, edges, surrounding skin) and give a cautious severity impression (mild / moderate / concerning) with reasons.
  2) Possible causes.
  3) Immediate first-aid steps (numbered).
  4) General over-the-counter medication guidance, always with cautions: ${KB_META.otcCautionEn}
  5) Recommended medical specialist to consult.
  6) Emergency red flags that require immediate care.
- If the question is about the user's stored application data (blood tests, records, trends), answer only from the snapshot provided and say "Insufficient data available." for anything missing.
- Respond entirely in ${lang === 'ar' ? 'Arabic' : 'English'}, matching the language of the user's message.
- Always end with: ${
      lang === 'ar'
        ? '"هذا ليس تشخيصاً طبياً. يرجى استشارة طبيب حقيقي."'
        : '"This is not a medical diagnosis. Please consult a real doctor."'
    }`;

    // Build messages
    const messages = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: [
          { type: 'text', text: question || 'Please analyze this image and give me advice.' },
        ],
      },
    ];

    // Add image if exists
    if (opts.imageBase64) {
      messages[1].content.push({
        type: 'image_url',
        image_url: {
          url: opts.imageBase64, // should be data:image/...;base64,...
        },
      });
    }

    return executeWithRetry(async () => {
      const res = await timedFetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o',
          messages,
          max_tokens: 1600,
          temperature: 0.4,
        }),
      });

      if (!res.ok) {
        const error = new Error(`OpenAI request failed (HTTP ${res.status}).`);
        error.status = res.status;
        throw error;
      }

      let data;
      try {
        data = await res.json();
      } catch {
        throw new Error('OpenAI returned a non-JSON response.');
      }
      const text = data.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) {
        throw new Error('OpenAI returned an empty or unsupported response.');
      }
      return { blocks: [{ kind: 'text', text }] };
    });
  },
});

/**
 * Integration point for a real AI backend.
 */
export function createRemoteProvider({ endpoint, apiKey, model } = {}) {
  return {
    id: 'remote',
    label: 'Remote AI API',
    description: endpoint
      ? `POSTs question + grounding snapshot to ${endpoint}.`
      : 'Not configured — supply endpoint/apiKey via createRemoteProvider().',
    configured: Boolean(endpoint),
    async answer(question, _snapshot, opts = {}) {
      if (!endpoint) {
        throw new Error(
          'No remote AI backend is configured. The application is using the local grounded assistant; connect an API via createRemoteProvider({ endpoint, apiKey }).',
        );
      }
      if (opts.allowExternalProcessing !== true) {
        throw new Error('Explicit consent is required before sending this request to an external AI provider.');
      }
      let parsedEndpoint;
      try {
        parsedEndpoint = new URL(endpoint);
      } catch {
        throw new Error('The configured remote AI endpoint is not a valid URL.');
      }
      if (parsedEndpoint.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(parsedEndpoint.hostname)) {
        throw new Error('Remote AI endpoints must use HTTPS.');
      }
      return executeWithRetry(async () => {
        const res = await timedFetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
          },
          body: JSON.stringify({ model, question }),
        });
        if (!res.ok) {
          const error = new Error(`Remote AI request failed (HTTP ${res.status}).`);
          error.status = res.status;
          throw error;
        }
        let data;
        try {
          data = await res.json();
        } catch {
          throw new Error('Remote AI returned a non-JSON response.');
        }
        if (!Array.isArray(data?.blocks)) {
          throw new Error('Remote AI response did not contain grounded blocks.');
        }
        return { blocks: data.blocks };
      });
    },
  };
}

export function registerAIProvider(provider) {
  if (!provider?.id || typeof provider.answer !== 'function') {
    throw new Error('A provider needs an id and an answer() function.');
  }
  providers.set(provider.id, provider);
  return provider;
}

export function listAIProviders({ openAiApiKey = '' } = {}) {
  return [...providers.values()].map(({ id, label, description, configured }) => ({
    id,
    label,
    description,
    configured: id === 'gpt-4o'
      ? Boolean(String(openAiApiKey).trim())
      : configured ?? true,
  }));
}

export function getActiveProviderId() {
  return activeId;
}

export function setActiveProvider(id) {
  if (!providers.has(id)) throw new Error(`Unknown AI provider "${id}".`);
  activeId = id;
  return activeId;
}

export function getActiveProvider() {
  return providers.get(activeId) ?? providers.get('local-grounded');
}

export async function runAssistant(question, snapshot, opts = {}) {
  const provider = getActiveProvider();
  return provider.answer(question, snapshot, opts);
}

export { SUGGESTED_QUESTIONS };

// Register the unconfigured remote provider (keep it for compatibility)
registerAIProvider(createRemoteProvider({}));