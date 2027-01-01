// Finishing a forced password change. Plain TypeScript (no Deno APIs) so it can be
// unit tested. The flag is only ever cleared together with a password that differs
// from the one the account has now.

export const MIN_PASSWORD_LENGTH = 8;

type AuthError = { message: string; code?: string } | null;

export type PasswordChangeDeps = {
  /** Tries to sign in with the proposed password (on a throwaway client). */
  signIn: (password: string) => Promise<{ error: AuthError }>;
  /** Writes the password and the cleared flag in one admin update. */
  save: (password: string, appMetadata: Record<string, unknown>) => Promise<{ error: AuthError }>;
};

export type PasswordChangeResult = { status: number; body: { success: true } | { error: string } };

const fail = (status: number, error: string): PasswordChangeResult => ({ status, body: { error } });

export async function finishForcedPasswordChange(
  password: unknown,
  appMetadata: Record<string, unknown>,
  deps: PasswordChangeDeps,
): Promise<PasswordChangeResult> {
  if (appMetadata.must_change_password !== true) return { status: 200, body: { success: true } };
  if (typeof password !== "string" || password.length < MIN_PASSWORD_LENGTH) {
    return fail(400, `Choose a password of at least ${MIN_PASSWORD_LENGTH} characters. Reload the page if you do not see the password fields.`);
  }

  const { error: probe } = await deps.signIn(password);
  // "Email not confirmed" is only reported once the password has matched.
  if (!probe || probe.code === "email_not_confirmed" || /email not confirmed/i.test(probe.message)) {
    return fail(400, "The new password must be different from your temporary password");
  }
  // Anything other than a wrong password means we could not tell: change nothing.
  if (probe.code !== "invalid_credentials" && !/invalid login credentials/i.test(probe.message)) {
    return fail(503, "Could not check your password. Please try again in a minute.");
  }

  // Set to false rather than removed: the auth server merges metadata keys.
  const { error } = await deps.save(password, { ...appMetadata, must_change_password: false });
  if (error) return fail(400, error.message);
  return { status: 200, body: { success: true } };
}
