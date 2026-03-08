/**
 * SafeHtml Component Tests -- XSS Prevention
 *
 * Verifies that the SafeHtml component (which uses isomorphic-dompurify)
 * properly sanitizes HTML, stripping dangerous content while allowing
 * safe formatting tags and HTML entities.
 */

import { describe, test, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SafeHtml from '@/components/SafeHtml';

describe('SafeHtml', () => {
  // ─── Safe HTML passes through ──────────────────────────────

  test('renders allowed HTML tags (strong, em)', () => {
    render(<SafeHtml html="<strong>Bold</strong> and <em>italic</em>" />);
    expect(screen.getByText('Bold')).toBeInTheDocument();
    expect(screen.getByText('Bold').tagName).toBe('STRONG');
    expect(screen.getByText('italic').tagName).toBe('EM');
  });

  test('renders list elements (ul, ol, li)', () => {
    const { container } = render(
      <SafeHtml html="<ul><li>Item 1</li><li>Item 2</li></ul>" />
    );
    const items = container.querySelectorAll('li');
    expect(items.length).toBe(2);
  });

  test('renders anchor tags with href', () => {
    render(
      <SafeHtml html='<a href="https://example.com" target="_blank">Link</a>' />
    );
    const link = screen.getByText('Link');
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('https://example.com');
  });

  test('renders br tags', () => {
    const { container } = render(<SafeHtml html="Line 1<br>Line 2" />);
    expect(container.querySelector('br')).not.toBeNull();
  });

  test('renders HTML entities correctly', () => {
    const { container } = render(
      <SafeHtml html="Price: $5,000 &mdash; includes &amp; covers" />
    );
    // HTML entities should be decoded, not shown literally
    expect(container.textContent).toContain('&');
    expect(container.textContent).toContain('Price:');
  });

  test('renders paragraph tags', () => {
    const { container } = render(<SafeHtml html="<p>Paragraph text</p>" />);
    expect(container.querySelector('p')).not.toBeNull();
  });

  // ─── XSS Prevention ────────────────────────────────────────

  test('strips script tags', () => {
    const { container } = render(
      <SafeHtml html='<script>alert("xss")</script>Safe text' />
    );
    expect(container.innerHTML).not.toContain('<script');
    expect(container.textContent).toContain('Safe text');
  });

  test('strips onerror attributes', () => {
    const { container } = render(
      <SafeHtml html='<img onerror="alert(1)" src="x" />' />
    );
    expect(container.innerHTML).not.toContain('onerror');
  });

  test('strips onclick attributes', () => {
    const { container } = render(
      <SafeHtml html='<div onclick="alert(1)">Click me</div>' />
    );
    expect(container.innerHTML).not.toContain('onclick');
  });

  test('strips javascript: URLs from anchors', () => {
    const { container } = render(
      <SafeHtml html='<a href="javascript:alert(1)">Click</a>' />
    );
    expect(container.innerHTML).not.toContain('javascript:');
  });

  test('strips iframe tags', () => {
    const { container } = render(
      <SafeHtml html='<iframe src="https://evil.com"></iframe>Safe' />
    );
    expect(container.innerHTML).not.toContain('<iframe');
  });

  test('strips svg with onload', () => {
    const { container } = render(
      <SafeHtml html='<svg onload="alert(1)"><circle></circle></svg>' />
    );
    expect(container.innerHTML).not.toContain('onload');
  });

  test('strips img tags (not in allowed list)', () => {
    const { container } = render(
      <SafeHtml html='<img src="x" onerror="alert(1)">Text' />
    );
    // img is not in ALLOWED_TAGS, so it should be stripped
    expect(container.innerHTML).not.toContain('<img');
  });

  test('strips body tag with onload', () => {
    const { container } = render(
      <SafeHtml html='<body onload="alert(1)">Content</body>' />
    );
    expect(container.innerHTML).not.toContain('onload');
    expect(container.innerHTML).not.toContain('<body');
  });

  test('strips nested XSS in math/table', () => {
    const { container } = render(
      <SafeHtml html='<math><mtext><table><mglyph><style><!--</style><img src=x onerror=alert(1)>' />
    );
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('<img');
  });

  // ─── XSS Payload Battery ─────────────────────────────────

  // Payloads that contain dangerous HTML tags/attributes
  const XSS_PAYLOADS_HTML = [
    '<script>alert("xss")</script>',
    '<img src=x onerror=alert(1)>',
    '<svg onload=alert(1)>',
    '"><script>alert(document.cookie)</script>',
    '<iframe src="javascript:alert(1)">',
    '<body onload=alert(1)>',
    '<input onfocus=alert(1) autofocus>',
    '<marquee onstart=alert(1)>',
    '<details open ontoggle=alert(1)>',
  ];

  XSS_PAYLOADS_HTML.forEach((payload) => {
    test(`neutralizes XSS payload: ${payload.slice(0, 50)}`, () => {
      const { container } = render(<SafeHtml html={payload} />);
      expect(container.innerHTML).not.toContain('<script');
      expect(container.innerHTML).not.toMatch(/on\w+\s*=/i);
    });
  });

  test('plain text "javascript:" is rendered as text (not executable)', () => {
    // When "javascript:alert('xss')" is just text (no href), it's safe --
    // DOMPurify correctly keeps it as text content since it's not in an attribute
    const { container } = render(<SafeHtml html="javascript:alert('xss')" />);
    expect(container.textContent).toContain("javascript:alert('xss')");
    // Verify it's text content, not an href
    expect(container.querySelector('a')).toBeNull();
  });

  // ─── Component Props ──────────────────────────────────────

  test('uses custom tag when specified', () => {
    const { container } = render(<SafeHtml html="Paragraph" tag="p" />);
    expect(container.querySelector('p')).not.toBeNull();
    expect(container.querySelector('p')?.textContent).toBe('Paragraph');
  });

  test('defaults to span tag', () => {
    const { container } = render(<SafeHtml html="Text" />);
    expect(container.querySelector('span')).not.toBeNull();
  });

  test('applies className prop', () => {
    const { container } = render(
      <SafeHtml html="Styled" className="test-class" />
    );
    const el = container.firstChild as HTMLElement;
    expect(el.className).toBe('test-class');
  });

  test('applies style prop', () => {
    const { container } = render(
      <SafeHtml html="Styled" style={{ color: 'red' }} />
    );
    const el = container.firstChild as HTMLElement;
    expect(el.style.color).toBe('red');
  });

  test('applies both className and style', () => {
    const { container } = render(
      <SafeHtml html="Both" className="my-class" style={{ fontSize: '14px' }} />
    );
    const el = container.firstChild as HTMLElement;
    expect(el.className).toBe('my-class');
    expect(el.style.fontSize).toBe('14px');
  });

  test('does not add className/style when not provided', () => {
    const { container } = render(<SafeHtml html="Plain" />);
    const el = container.firstChild as HTMLElement;
    expect(el.className).toBe('');
  });

  test('renders empty string without error', () => {
    const { container } = render(<SafeHtml html="" />);
    expect(container.firstChild).not.toBeNull();
    expect(container.textContent).toBe('');
  });
});
