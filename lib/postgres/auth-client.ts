import "server-only";
import { localSession, localSignIn, localSignOut, localUpdatePassword, localAdminUpdateUser, localCreateUser, localAdminDeleteUser, localInvite, localVerifyToken } from './auth';

async function userResult(action: () => Promise<unknown>) {
  try { return { data: { user: await action() }, error: null }; }
  catch (error) { return { data: { user: null }, error: { message: error instanceof Error ? error.message : 'Authentication failed' } }; }
}
export function localServerAuth() {
  return {
    getUser: () => userResult(localSession),
    async getClaims() { const result = await userResult(localSession); return { data: { claims: result.data.user }, error: result.error }; },
    signInWithPassword: (input: { email: string; password: string }) => userResult(() => localSignIn(input.email, input.password)),
    async signOut() { try { await localSignOut(); return { error: null }; } catch { return { error: { message: 'Unable to sign out' } }; } },
    updateUser: (input: { password?: string; current_password?: string; data?: Record<string, unknown> }) => userResult(async () => {
      if (input.password) return localUpdatePassword(input.password, input.current_password);
      const user = await localSession(); if (!user) throw new Error('Unauthorized');
      if (input.data) {
        const allowed = Object.fromEntries(Object.entries(input.data).filter(([key]) => ['first_name','last_name','phone','marketing_opt_in'].includes(key)));
        return localAdminUpdateUser(user.id, { user_metadata: allowed });
      }
      return user;
    }),
    verifyOtp: (input: { token_hash: string; type: string }) => userResult(() => localVerifyToken(input.token_hash, input.type)),
    exchangeCodeForSession: () => userResult(async () => { throw new Error('Legacy authentication links are no longer supported. Request a new email.'); }),
  };
}
export function localAdminAuth() {
  return {
    createUser: (input: Parameters<typeof localCreateUser>[0]) => userResult(() => localCreateUser(input)),
    updateUserById: (id: string, input: Parameters<typeof localAdminUpdateUser>[1]) => userResult(() => localAdminUpdateUser(id, input)),
    deleteUser: (id: string) => userResult(() => localAdminDeleteUser(id)),
    inviteUserByEmail: (email: string, options?: { data?: Record<string, unknown>; redirectTo?: string }) => userResult(() => localInvite(email, options?.data || {})),
  };
}
