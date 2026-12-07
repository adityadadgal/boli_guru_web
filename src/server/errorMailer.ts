import nodemailer from 'nodemailer';
import type {Transporter} from 'nodemailer';

export const DEFAULT_DEVELOPER_EMAIL = 'adityadadgal71@gmail.com';

export interface ErrorReportPayload {
  source: string;
  technicalMessage: string;
  stack?: string;
  httpStatus?: number;
  endpoint?: string;
  username?: string;
  userEmail?: string;
  userId?: string;
  classLevel?: number | string;
  boardCode?: string;
  boardName?: string;
  languageName?: string;
  languageCode?: string;
  screen?: string;
  url?: string;
  userAgent?: string;
  clientIp?: string;
  extra?: Record<string, unknown>;
}

const dedupCache = new Map<string, number>();
const ipRateWindow = new Map<string, {count: number; resetAt: number}>();
let cachedTransporter: {key: string; transporter: Transporter} | null = null;

function sanitizeHeader(val: string, maxLen = 140): string {
  return val.replace(/[\r\n]+/g, ' ').trim().slice(0, maxLen);
}

function sanitizeText(val: unknown, maxLen = 2000): string {
  if (val === undefined || val === null) return '';
  return String(val).trim().slice(0, maxLen);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isReportRateLimited(clientIp: string): boolean {
  const key = clientIp || 'unknown';
  const now = Date.now();
  const entry = ipRateWindow.get(key);
  if (!entry || entry.resetAt <= now) {
    ipRateWindow.set(key, {count: 1, resetAt: now + 60_000});
    if (ipRateWindow.size > 500) {
      const oldest = ipRateWindow.keys().next().value;
      if (oldest) ipRateWindow.delete(oldest);
    }
    return false;
  }
  entry.count += 1;
  return entry.count > 15;
}

function getDeveloperEmail(): string {
  const configured = (process.env.ERROR_REPORT_EMAIL || '').trim();
  return configured.includes('@') ? configured : DEFAULT_DEVELOPER_EMAIL;
}

function getSmtpTransporter(): Transporter | null {
  const user = (process.env.SMTP_USER || '').trim();
  const pass = (process.env.SMTP_PASS || '').trim();
  let host = (process.env.SMTP_HOST || '').trim();
  if (!host && user.toLowerCase().endsWith('@gmail.com')) {
    host = 'smtp.gmail.com';
  }
  if (!host || !user || !pass) return null;

  const port = Number(process.env.SMTP_PORT || 465);
  const secure = port === 465;
  const cacheKey = `${host}:${port}:${user}`;
  if (!cachedTransporter || cachedTransporter.key !== cacheKey) {
    cachedTransporter = {
      key: cacheKey,
      transporter: nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {user, pass},
      }),
    };
  }
  return cachedTransporter.transporter;
}

export async function dispatchErrorReportEmail(raw: ErrorReportPayload): Promise<{
  delivered: boolean;
  channel: 'smtp' | 'resend' | 'console_log';
}> {
  const nowIso = new Date().toISOString();
  const nowIst = new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'medium',
  });

  const source = sanitizeHeader(raw.source || 'Unknown Source', 80);
  const username = sanitizeHeader(raw.username || 'Guest / Unknown Student', 80);
  const userEmail = sanitizeHeader(raw.userEmail || 'Not provided', 120);
  const userId = sanitizeHeader(raw.userId || 'N/A', 128);
  const technicalMessage = sanitizeText(raw.technicalMessage || 'Unknown error', 2500);
  const stack = sanitizeText(raw.stack || '', 4000);
  const endpoint = sanitizeHeader(raw.endpoint || '', 120);
  const classLevel = sanitizeHeader(
    raw.classLevel !== undefined && raw.classLevel !== '' ? `Class ${raw.classLevel}` : 'N/A',
    30,
  );
  const board = sanitizeHeader(
    [raw.boardName, raw.boardCode].filter(Boolean).join(' / ') || 'N/A',
    120,
  );
  const language = sanitizeHeader(
    [raw.languageName, raw.languageCode].filter(Boolean).join(' / ') || 'N/A',
    80,
  );
  const screen = sanitizeHeader(raw.screen || 'N/A', 60);
  const url = sanitizeText(raw.url || '', 300);
  const userAgent = sanitizeText(raw.userAgent || '', 300);

  let extraJson = '';
  if (raw.extra && Object.keys(raw.extra).length > 0) {
    try {
      extraJson = JSON.stringify(raw.extra, null, 2).slice(0, 2000);
    } catch {
      extraJson = '';
    }
  }

  // Deduplicate identical errors within a 30-second window so inbox is never flooded
  const dedupKey = `${source}::${username}::${technicalMessage.slice(0, 140)}`;
  const now = Date.now();
  const lastSent = dedupCache.get(dedupKey) || 0;
  if (now - lastSent < 30_000) {
    return {delivered: false, channel: 'console_log'};
  }
  dedupCache.set(dedupKey, now);
  if (dedupCache.size > 200) {
    const oldest = dedupCache.keys().next().value;
    if (oldest) dedupCache.delete(oldest);
  }

  const recipient = getDeveloperEmail();
  const subject = sanitizeHeader(`[Boli-Guru Error] ${source} — User: ${username}`, 160);

  const plainBody = [
    `Boli-Guru Automated Error Report`,
    `========================================`,
    `Time (IST):     ${nowIst}`,
    `Time (UTC):     ${nowIso}`,
    `Source:         ${source}`,
    `Endpoint:       ${endpoint || 'Client'}`,
    `HTTP Status:    ${raw.httpStatus || 'N/A'}`,
    ``,
    `--- User & Learning Context ---`,
    `Username:       ${username}`,
    `User Email:     ${userEmail}`,
    `User UID:       ${userId}`,
    `Class Filter:   ${classLevel}`,
    `Board Filter:   ${board}`,
    `Language:       ${language}`,
    `Active Screen:  ${screen}`,
    `Page URL:       ${url || 'N/A'}`,
    `Browser / UA:   ${userAgent || 'N/A'}`,
    ``,
    `--- Technical Error Details ---`,
    technicalMessage,
    stack ? `\n--- Stack Trace ---\n${stack}` : '',
    extraJson ? `\n--- Additional Context ---\n${extraJson}` : '',
  ]
    .filter((line) => line !== undefined)
    .join('\n');

  const htmlBody = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #1e293b; max-width: 680px;">
      <h2 style="color: #c62828; margin: 0 0 12px;">Boli-Guru Error Report</h2>
      <p style="margin: 0 0 16px; color: #526072; font-size: 13px;">Captured automatically so the student never sees technical error details.</p>
      <table style="border-collapse: collapse; width: 100%; font-size: 13px; margin-bottom: 16px;">
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700; width: 150px;">Time (IST)</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(nowIst)} (${escapeHtml(nowIso)})</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">Username</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(username)}</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">User Email / UID</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(userEmail)} (${escapeHtml(userId)})</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">Source / Endpoint</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(source)} ${endpoint ? `(${escapeHtml(endpoint)})` : ''} ${raw.httpStatus ? `[HTTP ${raw.httpStatus}]` : ''}</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">Class &amp; Board</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(classLevel)} — ${escapeHtml(board)}</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">Language &amp; Screen</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(language)} | Screen: ${escapeHtml(screen)}</td></tr>
        <tr><td style="padding: 6px 10px; border: 1px solid #e2e8f0; font-weight: 700;">Browser / URL</td><td style="padding: 6px 10px; border: 1px solid #e2e8f0;">${escapeHtml(userAgent || 'N/A')}<br/><span style="color:#64748b;">${escapeHtml(url || '')}</span></td></tr>
      </table>
      <h3 style="font-size: 14px; margin: 12px 0 6px;">Technical Error</h3>
      <pre style="background: #fff1f2; border: 1px solid #fecdd3; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 12px; white-space: pre-wrap;">${escapeHtml(technicalMessage)}</pre>
      ${
        stack
          ? `<h3 style="font-size: 14px; margin: 12px 0 6px;">Stack Trace</h3><pre style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 11px; white-space: pre-wrap;">${escapeHtml(stack)}</pre>`
          : ''
      }
      ${
        extraJson
          ? `<h3 style="font-size: 14px; margin: 12px 0 6px;">Additional Context</h3><pre style="background: #f8fafc; border: 1px solid #e2e8f0; padding: 12px; border-radius: 8px; overflow-x: auto; font-size: 11px; white-space: pre-wrap;">${escapeHtml(extraJson)}</pre>`
          : ''
      }
    </div>
  `;

  // Always write structured server log for Cloud Run Logs observability
  console.error(
    '[Boli-Guru Error Report -> ' + recipient + ']',
    JSON.stringify({
      time: nowIso,
      source,
      endpoint,
      httpStatus: raw.httpStatus,
      username,
      userEmail,
      userId,
      classLevel,
      board,
      language,
      screen,
      technicalMessage,
    }),
  );

  // Delivery Channel 1: SMTP (Gmail App Password or custom SMTP in Settings > Secrets)
  const transporter = getSmtpTransporter();
  if (transporter) {
    try {
      const fromAddress = (process.env.SMTP_FROM || process.env.SMTP_USER || recipient).trim();
      await transporter.sendMail({
        from: `"Boli-Guru Error Alerts" <${fromAddress}>`,
        to: recipient,
        subject,
        text: plainBody,
        html: htmlBody,
      });
      return {delivered: true, channel: 'smtp'};
    } catch (smtpErr) {
      console.error(
        '[ErrorMailer SMTP failure]',
        smtpErr instanceof Error ? smtpErr.message : String(smtpErr),
      );
    }
  }

  // Delivery Channel 2: Resend API (if RESEND_API_KEY is configured in Settings > Secrets)
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const fromAddress = (process.env.SMTP_FROM || 'Boli-Guru Alerts <onboarding@resend.dev>').trim();
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipient],
          subject,
          text: plainBody,
          html: htmlBody,
        }),
      });
      if (resp.ok) {
        return {delivered: true, channel: 'resend'};
      }
      console.error('[ErrorMailer Resend failure]', resp.status, await resp.text().catch(() => ''));
    } catch (resendErr) {
      console.error(
        '[ErrorMailer Resend exception]',
        resendErr instanceof Error ? resendErr.message : String(resendErr),
      );
    }
  }

  return {delivered: false, channel: 'console_log'};
}
