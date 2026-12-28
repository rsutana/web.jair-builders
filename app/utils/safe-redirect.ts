/** The page to open after signing in, or `null` when the link could lead away from this site ("//evil.test"). */
export function safeRedirect(redirect: unknown): string | null {
  return typeof redirect === 'string' && /^\/(?![/\\\s])/.test(redirect) ? redirect : null
}
