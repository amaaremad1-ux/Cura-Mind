import { afterEach, describe, expect, it, vi } from 'vitest';
import { createRemoteProvider } from './aiService.js';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('remote AI provider', () => {
  it('does not retry a permanent HTTP rejection', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
    });
    vi.stubGlobal('fetch', fetchMock);
    const provider = createRemoteProvider({ endpoint: 'https://example.test/assistant' });

    await expect(provider.answer('Question', null, { allowExternalProcessing: true }))
      .rejects.toThrow('HTTP 400');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries a transient HTTP failure once and accepts the recovered result', async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: false, status: 503 })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({ blocks: [{ kind: 'text', text: 'Recovered answer' }] }),
      });
    vi.stubGlobal('fetch', fetchMock);
    const provider = createRemoteProvider({ endpoint: 'https://example.test/assistant' });

    const promise = provider.answer('Question', null, { allowExternalProcessing: true });
    await vi.advanceTimersByTimeAsync(250);
    await expect(promise).resolves.toEqual({
      blocks: [{ kind: 'text', text: 'Recovered answer' }],
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects malformed provider blocks instead of displaying partial results', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ blocks: [{ kind: 'text' }] }),
    }));
    const provider = createRemoteProvider({ endpoint: 'https://example.test/assistant' });

    await expect(provider.answer('Question', null, { allowExternalProcessing: true }))
      .rejects.toThrow('malformed result blocks');
  });
});
