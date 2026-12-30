// Place this in the backend root folder (next to .env) and run it:
//   npx tsx test-smtp.ts receiver@example.com
import 'reflect-metadata';
import { SmtpMailerService } from './src/email/smtp-mailer.service';

async function main(): Promise<void> {
  process.loadEnvFile('.env');

  const to = process.argv[2];
  if (!to) throw new Error('Receiver email dein: npx tsx test-smtp.ts receiver@example.com');

  const env = process.env;
  console.log('Config check (secrets print nahi hote):', {
    host: env.BREVO_SMTP_HOST || 'smtp-relay.brevo.com',
    port: env.BREVO_SMTP_PORT || '587',
    loginSet: Boolean(env.BREVO_SMTP_LOGIN),
    keyType: env.BREVO_SMTP_KEY?.startsWith('xsmtpsib-')
      ? 'Brevo SMTP key'
      : env.BREVO_SMTP_KEY?.startsWith('xkeysib-')
        ? 'GALAT: yeh Brevo API key hai, SMTP key chahiye'
        : env.BREVO_SMTP_KEY ? 'koi aur (Gmail app password ho to theek)' : 'MISSING',
    sender: env.BREVO_SENDER_EMAIL || 'MISSING',
  });

  await new SmtpMailerService().sendClientPasswordSetupEmail({
    to,
    recipientName: 'Test User',
    organizationName: 'SMTP Test',
    setupUrl: 'https://example.com/test',
    expiresAt: new Date(Date.now() + 86_400_000),
  });
  console.log('OK: SMTP server ne email accept kar li.');
}

main().catch((error: Error) => {
  console.error('FAILED:', error.message);
  process.exitCode = 1;
});