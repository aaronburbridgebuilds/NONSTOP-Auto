interface AIResponse {
  text: string;
  tokensUsed: number;
}

export class AIService {
  private apiKey: string;
  private provider: 'openai' | 'anthropic';

  constructor() {
    if (process.env.ANTHROPIC_API_KEY) {
      this.apiKey = process.env.ANTHROPIC_API_KEY;
      this.provider = 'anthropic';
    } else {
      this.apiKey = process.env.OPENAI_API_KEY ?? '';
      this.provider = 'openai';
    }
  }

  async generateResponse(
    systemPrompt: string,
    userMessage: string,
    context?: { contactName?: string; businessName?: string; vertical?: string }
  ): Promise<AIResponse> {
    if (this.provider === 'anthropic') {
      return this.callAnthropic(systemPrompt, userMessage);
    }
    return this.callOpenAI(systemPrompt, userMessage);
  }

  private async callAnthropic(systemPrompt: string, userMessage: string): Promise<AIResponse> {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-4-6',
        max_tokens: 500,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });

    if (!response.ok) throw new Error(`Anthropic API error: ${response.status}`);
    const data = await response.json() as { content: Array<{ text: string }>; usage: { output_tokens: number } };

    return {
      text: data.content[0].text,
      tokensUsed: data.usage.output_tokens,
    };
  }

  private async callOpenAI(systemPrompt: string, userMessage: string): Promise<AIResponse> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        max_tokens: 500,
      }),
    });

    if (!response.ok) throw new Error(`OpenAI API error: ${response.status}`);
    const data = await response.json() as { choices: Array<{ message: { content: string } }>; usage: { total_tokens: number } };

    return {
      text: data.choices[0].message.content,
      tokensUsed: data.usage.total_tokens,
    };
  }

  async generateNurtureMessage(
    vertical: string,
    touchpointNumber: number,
    contactName: string,
    businessName: string
  ): Promise<string> {
    const prompt = `You are a marketing automation expert for ${vertical} home service businesses.
Generate a brief, friendly ${touchpointNumber === 1 ? 'initial follow-up' : `touchpoint #${touchpointNumber}`} message for a lead.
Business: ${businessName}
Contact: ${contactName}
Keep it under 160 characters for SMS. Be conversational, not salesy.`;

    const response = await this.generateResponse(prompt, `Generate touchpoint #${touchpointNumber} message.`);
    return response.text;
  }
}
