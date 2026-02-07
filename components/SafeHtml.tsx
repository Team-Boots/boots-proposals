'use client';

import DOMPurify from 'isomorphic-dompurify';

const PURIFY_CONFIG = {
  ALLOWED_TAGS: ['strong', 'em', 'br', 'span', 'a', 'b', 'i', 'ul', 'ol', 'li', 'p', 'div', 'h3', 'h4'],
  ALLOWED_ATTR: ['href', 'target', 'rel', 'style', 'class'],
};

export default function SafeHtml({
  html,
  tag: Tag = 'span',
  className,
  style,
}: {
  html: string;
  tag?: keyof HTMLElementTagNameMap;
  className?: string;
  style?: React.CSSProperties;
}) {
  // Content is sanitized via DOMPurify before rendering
  const clean = DOMPurify.sanitize(html, PURIFY_CONFIG);
  const props: Record<string, unknown> = {};
  if (className) props.className = className;
  if (style) props.style = style;
  // eslint-disable-next-line react/no-danger
  return <Tag {...props} dangerouslySetInnerHTML={{ __html: clean }} />;
}
