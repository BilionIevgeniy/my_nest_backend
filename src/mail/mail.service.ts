import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SendContactFormDto } from './dto/send-contact-form.dto';
import { Resend } from 'resend';
import { escapeHtml } from './escape-html';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private resend: Resend;
  constructor(private configService: ConfigService) {
    this.resend = new Resend(this.configService.get<string>('RESEND_API_KEY'));
    this.logger.log('✅ Resend client initialized');
  }

  async sendContactEmail(dto: SendContactFormDto): Promise<{ success: boolean; message: string }> {
    const { name, email, message } = dto;
    const receiver = this.configService.get<string>('CONTACT_RECEIVER_EMAIL')!;

    // Build HTML email structure
    const htmlContent = `
      <h2>📩 New message from portfolio contact form</h2>
      <p><b>Sender name:</b> ${escapeHtml(name)}</p>
      <p><b>Sender email:</b> ${escapeHtml(email)}</p>
      <br />
      <p><b>Message:</b></p>
      <div style="padding: 15px; background-color: #f5f5f5; border-radius: 5px; border-left: 4px solid #007bff;">
        ${escapeHtml(message).replace(/\r?\n/g, '<br />')}
      </div>
    `;

    try {
      this.logger.log(`Attempting to send email from ${email}...`);

      const { error } = await this.resend.emails.send({
        from: 'Portfolio <onboarding@resend.dev>',
        to: receiver,
        subject: `📩 New email from ${name}`,
        replyTo: email,
        html: htmlContent,
      });

      if (error) {
        this.logger.error('Resend API error:', error.message);
        throw new InternalServerErrorException('Failed to send email.');
      }

      this.logger.log(`Email from ${email} successfully delivered.`);
      return { success: true, message: 'Email successfully sent!' };
    } catch (error: unknown) {
      this.logger.error('Error sending email via Resend:', error instanceof Error ? error.message : error);
      throw new InternalServerErrorException('Failed to send email. Please try again later.');
    }
  }
}
