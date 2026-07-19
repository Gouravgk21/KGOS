'use client';

export interface AIChatRequest {
  message: string;
  agentId?: string;
  agentName?: string;
  context?: string;
  history?: Array<{ role: 'user' | 'assistant'; content: string }>;
}

export async function requestAI(
  request: AIChatRequest,
  onUpdate?: (content: string) => void,
): Promise<string> {
  const response = await fetch('/api/ai/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...request,
      agentId: request.agentId ?? 'atlas',
      agentName: request.agentName ?? 'KGOS Assistant',
    }),
  });

  if (!response.ok) {
    let message = 'AI request failed. Please try again.';
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload.error) message = payload.error;
    } catch {
      // Keep the generic error when the response is not JSON.
    }
    throw new Error(message);
  }

  if (!response.body) {
    throw new Error('The AI service returned an empty response.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let accumulated = '';

  const processEvent = (event: string) => {
    for (const line of event.split('\n')) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (!data || data === '[DONE]') continue;

      try {
        const payload = JSON.parse(data) as { content?: string };
        if (payload.content) {
          accumulated += payload.content;
          onUpdate?.(accumulated);
        }
      } catch {
        // An incomplete event remains in the buffer until the next chunk.
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split('\n\n');
    buffer = events.pop() ?? '';
    events.forEach(processEvent);
  }

  buffer += decoder.decode();
  if (buffer.trim()) processEvent(buffer);

  const result = accumulated.trim();
  if (!result) throw new Error('The AI service returned no text.');
  return result;
}
