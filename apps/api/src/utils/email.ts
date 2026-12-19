import fs from 'fs';
import handlebars from 'handlebars';
import nodemailer from 'nodemailer';
import path from 'path';
import { appConfig } from '@/config';

export interface EmailTemplateData {
  email: string;
  token: string;
  urlLink?: string;
}

export class EmailService {
  private readonly fromAddress: string;
  private readonly transporter: nodemailer.Transporter | null;

  constructor() {
    this.fromAddress = `"Flicks Movie" <${appConfig.smtpUser || 'noreply@flicksmovie.com'}>`;

    if (!appConfig.smtpUser || !appConfig.smtpPass) {
      this.transporter = null;
    } else {
      this.transporter = nodemailer.createTransport({
        service: 'Gmail',
        auth: {
          user: appConfig.smtpUser,
          pass: appConfig.smtpPass,
        },
      });
    }
  }

  public async sendEmail(
    to: string,
    subject: string,
    templateName: string,
    data?: EmailTemplateData,
  ): Promise<void> {
    if (!this.transporter) {
      return;
    }
    try {
      const safeTemplate = path.basename(templateName);
      const templatePath = path.join(
        __dirname,
        '../templates',
        `${safeTemplate}.hbs`,
      );
      const urlLink =
        data?.urlLink ||
        `${appConfig.baseUrl}/api/verify-email?token=${encodeURIComponent(data?.token || '')}`;
      const escapedLink = handlebars.Utils.escapeExpression(urlLink);

      let html = `<p>Action link: <a href="${escapedLink}">${escapedLink}</a></p>`;
      if (fs.existsSync(templatePath)) {
        const templateSource = fs.readFileSync(templatePath, 'utf-8');
        const compileTemplate = handlebars.compile(templateSource);
        html = compileTemplate({ ...data, urlLink });
      }

      await this.transporter.sendMail({
        from: this.fromAddress,
        to,
        subject,
        html,
      });
    } catch (error) {
      console.error('Failed to send email:', error);
    }
  }
}

export const emailService = new EmailService();
export const sendEmail = (
  to: string,
  subject: string,
  templateName: string,
  data?: EmailTemplateData,
): Promise<void> => emailService.sendEmail(to, subject, templateName, data);
