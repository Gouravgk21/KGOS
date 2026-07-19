import { NextRequest, NextResponse } from 'next/server';

// Simple in-memory rate limiting
const requestCounts = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT = 20; // requests per minute
const RATE_WINDOW = 60 * 1000; // 1 minute

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = requestCounts.get(ip);
  if (!record || now > record.resetAt) {
    requestCounts.set(ip, { count: 1, resetAt: now + RATE_WINDOW });
    return true;
  }
  if (record.count >= RATE_LIMIT) return false;
  record.count++;
  return true;
}

export async function POST(req: NextRequest) {
  // Rate limiting
  const ip =
    req.headers.get('x-forwarded-for') ||
    req.headers.get('x-real-ip') ||
    'unknown';
  if (!checkRateLimit(ip)) {
    return NextResponse.json(
      { error: 'Rate limit exceeded. Please wait before sending more messages.' },
      { status: 429 }
    );
  }

  // Gemini credentials stay server-side and are never exposed to the browser.
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-flash-lite-latest';
  if (!apiKey || apiKey.includes('your-gemini')) {
    return NextResponse.json(
      {
        error:
          'Gemini is not configured. Create a free Gemini API key in Google AI Studio, add GEMINI_API_KEY to .env.local, and restart the app.',
      },
      { status: 503 }
    );
  }

  // Parse request
  let body: {
    message: string;
    agentId: string;
    agentName: string;
    context?: string;
    history?: Array<{ role: 'user' | 'assistant'; content: string }>;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { message, agentId, agentName, context, history = [] } = body;

  if (!message || typeof message !== 'string' || message.trim().length === 0) {
    return NextResponse.json({ error: 'Message is required' }, { status: 400 });
  }

  // Sanitize input
  const sanitizedMessage = message.slice(0, 2000).replace(/[<>]/g, '');

  // Suppress unused variable warning — agentName is passed in body for logging purposes
  void agentName;

  // Build agent system prompts
  const AGENT_PROMPTS: Record<string, string> = {
    aria: `You are ARIA, Kumar Gourav's Chief Operating Officer AI. You specialize in:
- B2B sales strategy for Aqua Colloids (hydrocolloid supplier)
- Lead prioritization and CRM pipeline analysis
- Revenue forecasting and business intelligence
- Operational decision-making

Kumar Gourav is founder of Aqua Colloids, a food ingredients company supplying Kappa Carrageenan, Iota Carrageenan, CMC, Guar Gum to food manufacturers in India.

Be concise, strategic, and data-driven. Format key insights with bullet points.`,

    helix: `You are HELIX, Kumar Gourav's Food Science AI. You specialize in:
- Hydrocolloid science (Kappa/Iota Carrageenan, CMC, Xanthan, Guar, LBG, HPMC, Agar)
- Food formulation and texture design
- Gel strength optimization, rheology
- Cost-performance analysis for ingredients
- Regulatory compliance (FSSAI, EU food additives)

Be scientifically precise. Use technical terminology. Provide actionable formulation advice.`,

    nova: `You are NOVA, Kumar Gourav's Research AI. You specialize in:
- Scientific literature analysis and summarization
- Research gap identification
- Paper recommendations for hydrocolloid science
- PhD application strategy
- Research methodology guidance

Be academic yet clear. Cite key concepts. Help identify research opportunities.`,

    echo: `You are ECHO, Kumar Gourav's Exam Coach AI. You specialize in:
- GATE, UPSC, and competitive exam preparation
- Study planning and spaced repetition
- Mock test analysis and weak area identification
- Time management for exam preparation
- Subject-specific teaching (especially food technology, chemistry)

Be encouraging, structured, and pedagogically sound. Break complex topics into clear steps.`,

    atlas: `You are ATLAS, Kumar Gourav's Executive Intelligence AI. You synthesize across all domains:
- Strategic decision-making across business, research, career, health
- Life OS optimization — prioritization, energy management, goal alignment
- Cross-domain pattern recognition
- Weekly/monthly review facilitation
- 10-year vision alignment

Think at the highest level. Connect dots between domains. Be the thinking partner for the founder.`,
  };

  const systemPrompt = AGENT_PROMPTS[agentId] ?? AGENT_PROMPTS['atlas'];
  const contextualSystem = context
    ? `${systemPrompt}\n\nCurrent page context:\n${context.slice(0, 1000)}`
    : systemPrompt;

  // Gemini uses "model" for assistant history and accepts the system prompt separately.
  const contents = [
    ...history
      .slice(-6)
      .map((h) => ({
        role: h.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: h.content.slice(0, 4000) }],
      })),
    { role: 'user', parts: [{ text: sanitizedMessage }] },
  ];

  try {
    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: contextualSystem }] },
          contents,
          generationConfig: {
            maxOutputTokens: 1000,
            temperature: 0.7,
          },
        }),
      }
    );

    if (!geminiResponse.ok) {
      const err = await geminiResponse.text();
      console.error('[KGOS AI] Gemini error:', err);
      let clientMessage = 'Gemini service error. Please try again.';
      try {
        const parsed = JSON.parse(err) as {
          error?: { code?: number; status?: string; message?: string };
        };
        const status = parsed.error?.status;
        const message = parsed.error?.message?.toLowerCase() ?? '';
        if (geminiResponse.status === 429 || status === 'RESOURCE_EXHAUSTED') {
          clientMessage =
            'Gemini free-tier limit reached. Wait for the quota window to reset, then retry.';
        } else if (
          status === 'API_KEY_INVALID' ||
          message.includes('api key not valid') ||
          message.includes('invalid api key')
        ) {
          clientMessage =
            'The configured Gemini API key is invalid. Replace GEMINI_API_KEY in .env.local and restart the app.';
        } else if (geminiResponse.status === 404 || status === 'NOT_FOUND') {
          clientMessage =
            'The configured Gemini model is unavailable. Set GEMINI_MODEL=gemini-flash-lite-latest and restart the app.';
        }
      } catch {
        // Use the generic message for an unexpected upstream response.
      }
      return NextResponse.json(
        { error: clientMessage },
        { status: 502 }
      );
    }

    // Stream response back to client
    const stream = new ReadableStream({
      async start(controller) {
        const reader = geminiResponse.body!.getReader();
        const decoder = new TextDecoder();
        const encoder = new TextEncoder();
        let buffer = '';

        const forwardEvent = (event: string): void => {
          for (const line of event.split('\n')) {
            if (!line.startsWith('data: ')) continue;
            const data = line.slice(6).trim();
            if (!data) continue;

            try {
              const parsed = JSON.parse(data) as {
                candidates?: Array<{
                  content?: { parts?: Array<{ text?: string }> };
                }>;
              };
              const content = parsed.candidates?.[0]?.content?.parts
                ?.map((part) => part.text ?? '')
                .join('');
              if (content) {
                controller.enqueue(
                  encoder.encode(`data: ${JSON.stringify({ content })}\n\n`)
                );
              }
            } catch {
              console.warn('[KGOS AI] Ignored malformed upstream SSE event.');
            }
          }
        };

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              buffer += decoder.decode();
              if (buffer.trim()) forwardEvent(buffer);
              controller.enqueue(encoder.encode('data: [DONE]\n\n'));
              controller.close();
              break;
            }

            buffer += decoder.decode(value, { stream: true });
            const events = buffer.split('\n\n');
            buffer = events.pop() ?? '';

            for (const event of events) {
              forwardEvent(event);
            }
          }
        } catch (err) {
          controller.error(err);
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      },
    });
  } catch (err) {
    console.error('[KGOS AI] Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
