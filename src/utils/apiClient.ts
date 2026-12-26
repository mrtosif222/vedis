/**
 * Returns standard API request headers for local VEDIS backend calls.
 * Zero API keys required.
 */
export function getApiHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return { ...extraHeaders };
}
