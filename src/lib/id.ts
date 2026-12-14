// Unique ids. crypto.randomUUID needs iOS 15.4+, so fall back to a random string on older phones.
export function newId(prefix = ''): string {
  try { if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return prefix + crypto.randomUUID(); } catch { /* ignore */ }
  return prefix + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10) + Math.random().toString(36).slice(2, 10);
}
