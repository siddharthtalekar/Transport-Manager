/**
 * Offline-safe UUID v4 generator for React Native / Hermes.
 * Uses globalThis.crypto.randomUUID when available, with an RFC 4122 v4 fallback
 * so it never crashes on Android devices lacking crypto.getRandomValues.
 */
export function generateId(): string {
  const cryptoObj = globalThis.crypto as { randomUUID?: () => string } | undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
