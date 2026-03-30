interface VapiAssistantConfig {
  name: string;
  greeting: string;
  instructions: string;
  transferNumber?: string;
  organizationId: string;
}

export class VapiService {
  private apiKey: string;
  private baseUrl = 'https://api.vapi.ai';

  constructor() {
    this.apiKey = process.env.VAPI_API_KEY ?? '';
  }

  async createAssistant(config: VapiAssistantConfig): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.baseUrl}/assistant`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: config.name,
        model: {
          provider: 'openai',
          model: 'gpt-4o',
          messages: [
            {
              role: 'system',
              content: config.instructions,
            },
          ],
        },
        voice: {
          provider: 'eleven-labs',
          voiceId: 'rachel',
        },
        firstMessage: config.greeting,
        endCallFunctionEnabled: true,
        transcriber: {
          provider: 'deepgram',
          model: 'nova-2',
        },
        serverUrl: `${process.env.API_URL}/webhooks/vapi`,
        serverUrlSecret: process.env.NEXTAUTH_SECRET,
        metadata: {
          organizationId: config.organizationId,
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Vapi API error: ${response.status} ${await response.text()}`);
    }

    return response.json();
  }

  async getAssistant(assistantId: string): Promise<Record<string, unknown>> {
    const response = await fetch(`${this.baseUrl}/assistant/${assistantId}`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
    });

    if (!response.ok) throw new Error(`Vapi API error: ${response.status}`);
    return response.json();
  }

  async listCalls(assistantId?: string): Promise<Record<string, unknown>[]> {
    const params = new URLSearchParams();
    if (assistantId) params.set('assistantId', assistantId);

    const response = await fetch(`${this.baseUrl}/call?${params}`, {
      headers: { 'Authorization': `Bearer ${this.apiKey}` },
    });

    if (!response.ok) throw new Error(`Vapi API error: ${response.status}`);
    return response.json() as Promise<Record<string, unknown>[]>;
  }
}
