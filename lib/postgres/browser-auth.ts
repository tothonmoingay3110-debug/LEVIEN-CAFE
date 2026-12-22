'use client';

const changed = 'levien-auth-changed';
async function call(action: string, values: Record<string, unknown> = {}) {
  const response = await fetch('/api/local-auth', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, ...values }), cache: 'no-store' });
  const result = await response.json().catch(() => ({ error: { message: 'Unable to complete account request.' } }));
  if (!result.error && !response.ok) result.error = { message: 'Unable to complete account request.' };
  if (!result.error) window.dispatchEvent(new Event(changed));
  return result;
}
export function browserAuth() {
  return {
    signInWithPassword: (input: { email: string; password: string }) => call('sign-in', input),
    signUp: (input: { email: string; password: string; options?: { data?: Record<string, unknown> } }) => call('sign-up', { email: input.email, password: input.password, metadata: input.options?.data || {} }),
    signOut: () => call('sign-out'),
    resetPasswordForEmail: (email: string) => call('forgot', { email }),
    updateUser: (input: { password?: string; current_password?: string }) => call('update', input),
    onAuthStateChange(callback: () => void) {
      const listener = () => callback();
      window.addEventListener(changed, listener);
      return { data: { subscription: { unsubscribe: () => window.removeEventListener(changed, listener) } } };
    },
  };
}
