import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import net from 'node:net';
import tls from 'node:tls';

class SmtpChannel {
  private buffer = '';
  private currentLines: string[] = [];
  private readonly responses: string[] = [];
  private readonly waiters: Array<{ resolve: (value: string) => void; reject: (error: Error) => void }> = [];

  private readonly onData = (chunk: Buffer | string) => {
    this.buffer += chunk.toString();
    let newline = this.buffer.indexOf('\r\n');
    while (newline >= 0) {
      const line = this.buffer.slice(0, newline);
      this.buffer = this.buffer.slice(newline + 2);
      this.currentLines.push(line);
      // SMTP multiline replies end with "250 "; continuation lines use "250-".
      if (/^\d{3} /.test(line)) {
        this.responses.push(this.currentLines.join('\r\n'));
        this.currentLines = [];
        this.flushWaiters();
      }
      newline = this.buffer.indexOf('\r\n');
    }
  };

  private readonly onError = (error: Error) => this.fail(error);
  private readonly onClose = () => this.fail(new Error('SMTP connection closed unexpectedly.'));

  constructor(readonly socket: net.Socket | tls.TLSSocket) {
    socket.on('data', this.onData);
    socket.on('error', this.onError);
    socket.on('close', this.onClose);
  }

  readResponse(): Promise<string> {
    const response = this.responses.shift();
    if (response) return Promise.resolve(response);
    return new Promise((resolve, reject) => this.waiters.push({ resolve, reject }));
  }

  async command(command: string, expectedCodes: number[]): Promise<string> {
    const responsePromise = this.readResponse();
    this.socket.write(`${command}\r\n`);
    const response = await responsePromise;
    this.assertCode(response, expectedCodes);
    return response;
  }

  async readGreeting(): Promise<string> {
    const response = await this.readResponse();
    this.assertCode(response, [220]);
    return response;
  }

  async sendData(message: string): Promise<string> {
    const responsePromise = this.readResponse();
    this.socket.write(`${message}\r\n.\r\n`);
    const response = await responsePromise;
    this.assertCode(response, [250]);
    return response;
  }

  detach(): void {
    this.socket.off('data', this.onData);
    this.socket.off('error', this.onError);
    this.socket.off('close', this.onClose);
  }

  private assertCode(response: string, expectedCodes: number[]): void {
    const code = Number(response.slice(0, 3));
    if (!expectedCodes.includes(code)) {
      throw new Error(`SMTP server rejected a command (${response.split('\r\n').at(-1) || 'unknown response'}).`);
    }
  }

  private flushWaiters(): void {
    while (this.responses.length && this.waiters.length) {
      this.waiters.shift()!.resolve(this.responses.shift()!);
    }
  }

  private fail(error: Error): void {
    while (this.waiters.length) this.waiters.shift()!.reject(error);
  }
}

function cleanHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function base64Lines(value: string): string {
  return Buffer.from(value, 'utf8').toString('base64').replace(/.{1,76}/g, '$&\r\n').trimEnd();
}

function encodeHeader(value: string): string {
  return `=?UTF-8?B?${Buffer.from(cleanHeader(value), 'utf8').toString('base64')}?=`;
}

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (character) => entities[character] || character);
}

@Injectable()
export class SmtpMailerService {
  private readonly host = process.env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com';
  private readonly port = Number(process.env.BREVO_SMTP_PORT || 587);
  private readonly login = process.env.BREVO_SMTP_LOGIN || '';
  private readonly key = process.env.BREVO_SMTP_KEY || '';
  private readonly senderEmail = process.env.BREVO_SENDER_EMAIL || '';
  private readonly senderName = process.env.BREVO_SENDER_NAME || 'IRS Management';

  isConfigured(): boolean {
    return Boolean(this.host && this.login && this.key && this.senderEmail);
  }

  async sendClientPasswordSetupEmail(input: {
    to: string;
    recipientName: string;
    organizationName: string;
    setupUrl: string;
    expiresAt: Date;
  }): Promise<void> {
    this.assertConfigured();

    const recipient = cleanHeader(input.recipientName || input.to);
    const organization = cleanHeader(input.organizationName);
    const expiryText = input.expiresAt.toLocaleString('en-US', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
    }) + ' UTC';
    const textBody = [
      `Hello ${recipient},`,
      '',
      `Your client portal for ${organization} is ready. Use the secure link below to create your password:`,
      input.setupUrl,
      '',
      `This link expires on ${expiryText}. If you were not expecting this email, you can ignore it.`,
      '',
      'IRS Management',
    ].join('\n');
    const htmlBody = `<!doctype html><html><body style="margin:0;background:#f4f7fb;padding:32px;font-family:Arial,sans-serif;color:#172033"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5eaf1;border-radius:18px;padding:32px"><p style="font-size:12px;font-weight:700;letter-spacing:1px;color:#0284c7">IRS MANAGEMENT</p><h1 style="font-size:24px;margin:18px 0 12px">Set up your client portal</h1><p>Hello ${escapeHtml(recipient)},</p><p>Your client portal for <strong>${escapeHtml(organization)}</strong> is ready. Use the button below to securely create your password.</p><p style="margin:28px 0"><a href="${escapeHtml(input.setupUrl)}" style="display:inline-block;background:#0284c7;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700">Create password</a></p><p style="font-size:13px;color:#64748b">This link expires on ${escapeHtml(expiryText)}. If you were not expecting this email, you can ignore it.</p><p style="margin-top:28px;font-size:13px;color:#64748b">IRS Management</p></div></body></html>`;

    await this.send(input.to, 'Set up your IRS Client Portal password', textBody, htmlBody);
  }

  async sendTeamInvitationEmail(input: {
    to: string;
    recipientName: string;
    roleLabel: string;
    setupUrl: string;
    expiresAt: Date;
  }): Promise<void> {
    this.assertConfigured();

    const recipient = cleanHeader(input.recipientName || input.to);
    const role = cleanHeader(input.roleLabel);
    const expiryText = input.expiresAt.toLocaleString('en-US', {
      dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
    }) + ' UTC';
    const textBody = [
      `Hello ${recipient},`,
      '',
      `You have been invited to join IRS Management as a ${role}. Use the secure link below to create your password:`,
      input.setupUrl,
      '',
      'After creating your password, sign in with this email address in the IRS Team Mobile App.',
      '',
      `This link expires on ${expiryText}. If you were not expecting this email, you can ignore it.`,
      '',
      'IRS Management',
    ].join('\n');
    const htmlBody = `<!doctype html><html><body style="margin:0;background:#f4f7fb;padding:32px;font-family:Arial,sans-serif;color:#172033"><div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e5eaf1;border-radius:18px;padding:32px"><p style="font-size:12px;font-weight:700;letter-spacing:1px;color:#0284c7">IRS MANAGEMENT</p><h1 style="font-size:24px;margin:18px 0 12px">You're invited to the team</h1><p>Hello ${escapeHtml(recipient)},</p><p>You have been invited to join IRS Management as a <strong>${escapeHtml(role)}</strong>. Use the button below to securely create your password.</p><p style="margin:28px 0"><a href="${escapeHtml(input.setupUrl)}" style="display:inline-block;background:#0284c7;color:#fff;text-decoration:none;padding:14px 22px;border-radius:10px;font-weight:700">Create password</a></p><p>After creating your password, sign in with this email address in the <strong>IRS Team Mobile App</strong>.</p><p style="font-size:13px;color:#64748b">This link expires on ${escapeHtml(expiryText)}. If you were not expecting this email, you can ignore it.</p><p style="margin-top:28px;font-size:13px;color:#64748b">IRS Management</p></div></body></html>`;

    await this.send(input.to, 'You are invited to join IRS Management', textBody, htmlBody);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      const missing = [
        ['BREVO_SMTP_LOGIN', this.login],
        ['BREVO_SMTP_KEY', this.key],
        ['BREVO_SENDER_EMAIL', this.senderEmail],
      ].filter(([, value]) => !value).map(([name]) => name);
      throw new Error(`SMTP is not configured. Missing in backend/.env: ${missing.join(', ')}`);
    }
    if (![465, 587, 2525].includes(this.port)) {
      throw new Error('BREVO_SMTP_PORT must be 465, 587, or 2525.');
    }
  }

  private async send(to: string, subject: string, textBody: string, htmlBody: string): Promise<void> {
    const boundary = `irs-${randomUUID()}`;
    const message = [
      `From: ${encodeHeader(this.senderName)} <${cleanHeader(this.senderEmail)}>`,
      `To: <${cleanHeader(to)}>`,
      `Subject: ${encodeHeader(subject)}`,
      `Date: ${new Date().toUTCString()}`,
      `Message-ID: <${randomUUID()}@${this.host}>`,
      'MIME-Version: 1.0',
      `Content-Type: multipart/alternative; boundary="${boundary}"`,
      '',
      `--${boundary}`,
      'Content-Type: text/plain; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      base64Lines(textBody),
      `--${boundary}`,
      'Content-Type: text/html; charset=utf-8',
      'Content-Transfer-Encoding: base64',
      '',
      base64Lines(htmlBody),
      `--${boundary}--`,
    ].join('\r\n').replace(/^\./gm, '..');

    console.log('[BREVO SMTP] Sending email:', {
      host: this.host,
      port: this.port,
      sender: this.senderEmail,
      recipient: to,
    });

    const smtpResponse = await this.deliver(to, message);

    console.log('[BREVO SMTP] Final server response:', smtpResponse);
  }

  private async deliver(recipient: string, message: string): Promise<void> {
    const implicitTls = this.port === 465;
    const initialSocket = implicitTls
      ? tls.connect({ host: this.host, port: this.port, servername: this.host, rejectUnauthorized: true })
      : net.createConnection({ host: this.host, port: this.port });
    initialSocket.setTimeout(20_000, () => initialSocket.destroy(new Error('SMTP connection timed out.')));

    let activeSocket: net.Socket | tls.TLSSocket = initialSocket;
    // Attach the SMTP reader immediately so the server's greeting cannot arrive
    // before a data listener exists.
    let channel: SmtpChannel | null = new SmtpChannel(activeSocket);
    try {
      await new Promise<void>((resolve, reject) => {
        const eventName = implicitTls ? 'secureConnect' : 'connect';
        initialSocket.once(eventName, resolve);
        initialSocket.once('error', reject);
      });
      await channel.readGreeting();
      await channel.command(`EHLO irs-management.local`, [250]);

      if (!implicitTls) {
        await channel.command('STARTTLS', [220]);
        channel.detach();
        const secured = tls.connect({ socket: activeSocket, servername: this.host, rejectUnauthorized: true });
        secured.setTimeout(20_000, () => secured.destroy(new Error('SMTP TLS connection timed out.')));
        await new Promise<void>((resolve, reject) => {
          secured.once('secureConnect', resolve);
          secured.once('error', reject);
        });
        activeSocket = secured;
        channel = new SmtpChannel(activeSocket);
        await channel.command('EHLO irs-management.local', [250]);
      }

      await channel.command('AUTH LOGIN', [334]);
      await channel.command(Buffer.from(this.login, 'utf8').toString('base64'), [334]);
      await channel.command(Buffer.from(this.key, 'utf8').toString('base64'), [235]);
      await channel.command(`MAIL FROM:<${cleanHeader(this.senderEmail)}>`, [250]);
      await channel.command(`RCPT TO:<${cleanHeader(recipient)}>`, [250, 251]);
      await channel.command('DATA', [354]);

      const dataResponse = await channel.sendData(message);

      console.log('[BREVO SMTP] DATA accepted:', { recipient, response: dataResponse });

      try { await channel.command('QUIT', [221]); } catch {
        // Message has already been accepted by the SMTP server.
      }
    } finally {
      channel?.detach();
      activeSocket.destroy();
    }
  }
}
