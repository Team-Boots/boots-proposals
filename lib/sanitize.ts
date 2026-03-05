import DOMPurify from 'isomorphic-dompurify';

const PURIFY_CONFIG = {
  ALLOWED_TAGS: ['strong', 'em', 'br', 'span', 'a', 'b', 'i', 'ul', 'ol', 'li', 'p', 'div', 'h3', 'h4'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'class'],
};

export function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, PURIFY_CONFIG);
}
