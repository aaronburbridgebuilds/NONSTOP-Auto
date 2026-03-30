import Twilio from 'twilio';

export class TwilioService {
  private client: Twilio.Twilio;
  private fromNumber: string;

  constructor() {
    this.client = Twilio(
      process.env.TWILIO_ACCOUNT_SID ?? '',
      process.env.TWILIO_AUTH_TOKEN ?? ''
    );
    this.fromNumber = process.env.TWILIO_PHONE_NUMBER ?? '';
  }

  async sendSMS(to: string, body: string): Promise<{ success: boolean; sid?: string; error?: string }> {
    try {
      const message = await this.client.messages.create({
        body,
        from: this.fromNumber,
        to,
      });
      return { success: true, sid: message.sid };
    } catch (error) {
      console.error('Twilio SMS error:', error);
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  validateWebhook(signature: string, url: string, params: Record<string, string>): boolean {
    return Twilio.validateRequest(
      process.env.TWILIO_AUTH_TOKEN ?? '',
      signature,
      url,
      params
    );
  }
}
