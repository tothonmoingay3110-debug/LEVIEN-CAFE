import "server-only";

export function authEmailSettings() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = (process.env.AUTH_FROM_EMAIL || process.env.NOTIFICATION_FROM_EMAIL)?.trim();
  const origin = new URL(process.env.NEXT_PUBLIC_SITE_URL || '');
  if (!key || !from || from.includes('example.invalid') || origin.protocol !== 'https:') throw new Error('Account email delivery is not configured.');
  return { key, from, origin: origin.origin };
}
export async function sendAccountLink(to: string, token: string, purpose: 'signup' | 'recovery' | 'invite') {
  const config = authEmailSettings();
  const link = new URL('/auth/confirm', config.origin);
  link.searchParams.set('token_hash', token);
  link.searchParams.set('type', purpose);
  const reset = purpose === 'recovery' || purpose === 'invite';
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: config.from, to: [to], subject: reset ? 'Set your LEVIEN CAFE password' : 'Confirm your LEVIEN CAFE email',
      text: `Open this link to ${reset ? 'set your password' : 'confirm your email'}:\n\n${link.href}\n\nThis link expires in one hour and can be used once. If you did not request it, ignore this email.` }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error('Unable to send account email. Please try again.');
}
