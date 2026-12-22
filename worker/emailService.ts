/**
 * Transactional email delivery using Cloudflare Email Service (`send_email` binding).
 *
 * Uses zero virtual imports (no `cloudflare:email`) so Worker modules remain directly
 * importable in Node / Vite SSR regression tests.
 */

export interface EmailAddress {
  email: string;
  name?: string;
}

export interface SendEmailPayload {
  from: string | EmailAddress;
  to: string | EmailAddress | Array<string | EmailAddress>;
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string | EmailAddress;
  headers?: Record<string, string>;
}

export interface SendEmailBinding {
  send(message: SendEmailPayload): Promise<{ messageId?: string } | void>;
}

export interface EmailEnv {
  EMAIL?: SendEmailBinding;
  EMAIL_FROM?: string;
  EMAIL_FROM_NAME?: string;
}

export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

const DEFAULT_FROM = 'noreply@mikdash.app';
const DEFAULT_FROM_NAME = 'The Third Beis HaMikdash';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isEmailConfigured(env: EmailEnv): boolean {
  const from = (env.EMAIL_FROM ?? DEFAULT_FROM).trim();
  return Boolean(env.EMAIL && typeof env.EMAIL.send === 'function' && from.includes('@'));
}

function senderOf(env: EmailEnv): EmailAddress {
  const email = (env.EMAIL_FROM ?? DEFAULT_FROM).trim() || DEFAULT_FROM;
  const name = (env.EMAIL_FROM_NAME ?? DEFAULT_FROM_NAME).trim() || DEFAULT_FROM_NAME;
  return { email, name };
}

function safeGreetingName(name: string): string {
  const cleaned = name.replace(/[\r\n\u0000-\u001F\u007F]/g, '').trim().slice(0, 80);
  return cleaned || 'Friend';
}

function renderEmailLayout(opts: {
  preheader: string;
  heading: string;
  greeting: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaUrl: string;
  footnote: string;
}): string {
  const preheader = escapeHtml(opts.preheader);
  const heading = escapeHtml(opts.heading);
  const greeting = escapeHtml(opts.greeting);
  const ctaLabel = escapeHtml(opts.ctaLabel);
  const ctaUrl = escapeHtml(opts.ctaUrl);
  const footnote = escapeHtml(opts.footnote);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${heading}</title>
</head>
<body style="margin:0;padding:0;background:#0b0a0d;color:#f3ead6;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${preheader}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#0b0a0d;padding:28px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:540px;background:#15120f;border:1px solid #4d3f22;border-radius:10px;padding:28px 26px;">
          <tr>
            <td>
              <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.14em;text-transform:uppercase;color:#e0be5a;">The Third Beis HaMikdash · mikdash.app</p>
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:600;color:#f3ead6;font-family:Georgia,serif;">${heading}</h1>
              <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#f3ead6;">${greeting}</p>
              <div style="margin:0 0 22px;font-size:15px;line-height:1.6;color:#d6ccb6;">${opts.bodyHtml}</div>
              <p style="margin:0 0 22px;">
                <a href="${ctaUrl}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#e0be5a;color:#161108;font-size:15px;font-weight:600;text-decoration:none;">${ctaLabel}</a>
              </p>
              <p style="margin:0 0 14px;font-size:13px;line-height:1.55;color:#a89e88;word-break:break-all;">If the button does not open, copy and paste this link into your browser:<br /><a href="${ctaUrl}" style="color:#e0be5a;text-decoration:underline;">${ctaUrl}</a></p>
              <hr style="border:0;border-top:1px solid #352b19;margin:20px 0 14px;" />
              <p style="margin:0;font-size:12px;line-height:1.55;color:#9a907c;">${footnote}</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function deliver(env: EmailEnv, payload: Omit<SendEmailPayload, 'from'>): Promise<EmailSendResult> {
  if (!isEmailConfigured(env)) return { sent: false, reason: 'email_not_configured' };
  try {
    await env.EMAIL!.send({
      from: senderOf(env),
      ...payload,
    });
    return { sent: true };
  } catch (error) {
    console.error('email: delivery failed', error);
    return { sent: false, reason: 'email_delivery_failed' };
  }
}

export async function sendVerificationEmail(
  env: EmailEnv,
  opts: { to: string; name: string; verifyUrl: string },
): Promise<EmailSendResult> {
  const safeName = safeGreetingName(opts.name);
  const subject = 'Verify your email · The Third Beis HaMikdash';
  const html = renderEmailLayout({
    preheader: 'Confirm your email address to enable shareable custom tours.',
    heading: 'Verify your email address',
    greeting: `Shalom ${safeName},`,
    bodyHtml:
      'Thank you for creating an account on <strong>The Third Beis HaMikdash 3D</strong>. Please confirm your email address so you can create shareable links for your custom tours and Shiurim. This link expires in <strong>24 hours</strong>.',
    ctaLabel: 'Verify Email Address',
    ctaUrl: opts.verifyUrl,
    footnote:
      'You can ignore this message if you did not create an account on mikdash.app. No action will be taken without clicking the link.',
  });
  const text = [
    `Shalom ${safeName},`,
    '',
    'Thank you for creating an account on The Third Beis HaMikdash 3D (mikdash.app).',
    'Confirm your email address to enable shareable links for your custom tours and Shiurim:',
    '',
    opts.verifyUrl,
    '',
    'This link expires in 24 hours.',
    'If you did not create this account, you can safely ignore this email.',
  ].join('\n');
  return deliver(env, { to: opts.to, subject, html, text });
}

export async function sendPasswordResetEmail(
  env: EmailEnv,
  opts: { to: string; name: string; resetUrl: string },
): Promise<EmailSendResult> {
  const safeName = safeGreetingName(opts.name);
  const subject = 'Reset your password · The Third Beis HaMikdash';
  const html = renderEmailLayout({
    preheader: 'Reset your mikdash.app account password (link expires in 30 minutes).',
    heading: 'Reset your password',
    greeting: `Shalom ${safeName},`,
    bodyHtml:
      'We received a request to reset the password for your <strong>The Third Beis HaMikdash 3D</strong> account. Use the button below to choose a new password. For your security, this link expires in <strong>30 minutes</strong> and works only once.',
    ctaLabel: 'Choose New Password',
    ctaUrl: opts.resetUrl,
    footnote:
      'If you did not request a password reset, you can safely ignore this email — your password has not changed.',
  });
  const text = [
    `Shalom ${safeName},`,
    '',
    'We received a request to reset the password for your The Third Beis HaMikdash 3D account.',
    'Choose a new password using the link below (expires in 30 minutes and works once):',
    '',
    opts.resetUrl,
    '',
    'If you did not request this reset, you can safely ignore this email — your password has not changed.',
  ].join('\n');
  return deliver(env, { to: opts.to, subject, html, text });
}

export async function sendProjectUpdateEmail(
  env: EmailEnv,
  opts: {
    to: string;
    name: string;
    subject: string;
    heading: string;
    bodyHtml: string;
    bodyText: string;
    unsubscribeUrl: string;
  },
): Promise<EmailSendResult> {
  const safeName = safeGreetingName(opts.name);
  const safeUnsub = escapeHtml(opts.unsubscribeUrl);
  const html = renderEmailLayout({
    preheader: opts.heading,
    heading: opts.heading,
    greeting: `Shalom ${safeName},`,
    bodyHtml: `${opts.bodyHtml}<p style="margin:18px 0 0;font-size:12px;color:#9a907c;">Prefer not to receive project updates? <a href="${safeUnsub}" style="color:#e0be5a;text-decoration:underline;">Unsubscribe in one click</a>.</p>`,
    ctaLabel: 'Open The Third Beis HaMikdash',
    ctaUrl: 'https://mikdash.app/',
    footnote:
      'You are receiving this email because you agreed to receive account and occasional project update emails when signing up for mikdash.app. You may unsubscribe anytime above or in My Account.',
  });
  const text = [
    `Shalom ${safeName},`,
    '',
    opts.bodyText,
    '',
    'Open mikdash.app: https://mikdash.app/',
    `Unsubscribe from project updates: ${opts.unsubscribeUrl}`,
  ].join('\n');
  return deliver(env, {
    to: opts.to,
    subject: opts.subject,
    html,
    text,
    headers: {
      'List-Unsubscribe': `<${opts.unsubscribeUrl}>`,
      'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
    },
  });
}

export async function sendAdminFeedbackReplyEmail(
  env: EmailEnv,
  opts: {
    to: string;
    name: string;
    subject: string;
    replyText: string;
    originalTitle: string;
    publicIssueUrl?: string;
    replyTo?: string;
  },
): Promise<EmailSendResult> {
  const safeName = safeGreetingName(opts.name);
  const cleanSubject = opts.subject.replace(/[\r\n\u0000-\u001F\u007F]/g, ' ').trim().slice(0, 180)
    || `Re: ${opts.originalTitle || 'Your feedback'} · The Third Beis HaMikdash`;
  const cleanReply = opts.replyText.replace(/\r\n?/g, '\n').trim();
  const paragraphsHtml = cleanReply
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 12px;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`)
    .join('');
  const ctaUrl = opts.publicIssueUrl && /^https?:\/\//i.test(opts.publicIssueUrl)
    ? opts.publicIssueUrl
    : 'https://mikdash.app/';
  const ctaLabel = opts.publicIssueUrl && /^https?:\/\//i.test(opts.publicIssueUrl)
    ? 'View Public Report'
    : 'Open The Third Beis HaMikdash';
  const html = renderEmailLayout({
    preheader: cleanReply.slice(0, 140),
    heading: opts.originalTitle ? `Re: ${opts.originalTitle}` : 'Reply to your feedback',
    greeting: `Shalom ${safeName},`,
    bodyHtml: paragraphsHtml,
    ctaLabel,
    ctaUrl,
    footnote:
      'You are receiving this email in direct response to feedback you submitted on mikdash.app. You can reply directly to this message to continue the conversation.',
  });
  const textLines = [
    `Shalom ${safeName},`,
    '',
    cleanReply,
    '',
    `${ctaLabel}: ${ctaUrl}`,
    '',
    '— The Third Beis HaMikdash 3D (mikdash.app)',
  ];
  const replyToAddr = opts.replyTo?.trim();
  return deliver(env, {
    to: opts.to,
    subject: cleanSubject,
    html,
    text: textLines.join('\n'),
    ...(replyToAddr && replyToAddr.includes('@')
      ? { replyTo: { email: replyToAddr, name: 'The Third Beis HaMikdash Team' } }
      : {}),
  });
}
