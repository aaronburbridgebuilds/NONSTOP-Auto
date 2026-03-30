import sgMail from '@sendgrid/mail';

export class SendGridService {
  private fromEmail: string;

  constructor() {
    sgMail.setApiKey(process.env.SENDGRID_API_KEY ?? '');
    this.fromEmail = process.env.SENDGRID_FROM_EMAIL ?? 'noreply@nonstop.auto';
  }

  async sendEmail(
    to: string,
    subject: string,
    html: string,
    options?: { fromName?: string; replyTo?: string }
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await sgMail.send({
        to,
        from: { email: this.fromEmail, name: options?.fromName ?? 'NONSTOP Auto' },
        subject,
        html,
        replyTo: options?.replyTo,
      });
      return { success: true };
    } catch (error) {
      console.error('SendGrid email error:', error);
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }

  async sendTemplateEmail(
    to: string,
    templateId: string,
    dynamicData: Record<string, string>
  ): Promise<{ success: boolean; error?: string }> {
    try {
      await sgMail.send({
        to,
        from: { email: this.fromEmail, name: 'NONSTOP Auto' },
        templateId,
        dynamicTemplateData: dynamicData,
      });
      return { success: true };
    } catch (error) {
      console.error('SendGrid template email error:', error);
      return { success: false, error: error instanceof Error ? error.message : String(error) };
    }
  }
}
