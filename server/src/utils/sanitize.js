const HTML_ESCAPE_MAP = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapes regex metacharacters in untrusted search strings to prevent ReDoS / invalid regex errors.
 */
export const escapeRegex = (value = '') =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Escapes HTML entities before interpolating user-controlled strings into email templates.
 */
export const escapeHtml = (value = '') =>
  String(value).replace(/[&<>"']/g, (ch) => HTML_ESCAPE_MAP[ch]);
