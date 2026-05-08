'use client';

import sanitizeHtml from 'sanitize-html';

const SANITIZE_CONFIG: sanitizeHtml.IOptions = {
  allowedTags: ['strong', 'em', 'br', 'span', 'a', 'b', 'i', 'ul', 'ol', 'li', 'p', 'div', 'h3', 'h4'],
  allowedAttributes: {
    '*': ['class'],
    a: ['href', 'target', 'rel'],
  },
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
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
  const clean = sanitizeHtml(html, SANITIZE_CONFIG);
  const props: Record<string, unknown> = {};
  if (className) props.className = className;
  if (style) props.style = style;
  return <Tag {...props} dangerouslySetInnerHTML={{ __html: clean }} />;
}
