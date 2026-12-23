// Rendered on the server, as the other `packages/ui` tests are (no DOM library). The library's own component still
// renders; the mock only records the props it receives, so the test can call Turnstile's callbacks.
import type { TurnstileProps as WidgetProps } from '@marsidev/react-turnstile';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Turnstile } from './index.ts';

const widget = vi.hoisted(() => ({ props: undefined as WidgetProps | undefined }));

vi.mock(import('@marsidev/react-turnstile'), async (importOriginal) => {
  const actual = await importOriginal();
  const { createElement } = await import('react');
  const Recorded = (props: WidgetProps) => {
    widget.props = props;
    return createElement(actual.Turnstile, props);
  };
  return { ...actual, Turnstile: Recorded as unknown as typeof actual.Turnstile };
});

const SITE_KEY = '1x00000000000000000000AA';
const NONCE = 'AAAAAAAAAAAAAAAAAAAAAA==';

function render(onToken: (token: string | null) => void = () => undefined, siteKey = SITE_KEY, nonce = NONCE) {
  const html = renderToStaticMarkup(<Turnstile siteKey={siteKey} nonce={nonce} onToken={onToken} />);
  if (!widget.props) throw new Error('the widget did not render');
  return { html, props: widget.props };
}

beforeEach(() => {
  widget.props = undefined;
});

describe('Turnstile', () => {
  it.each([[''], ['   ']])('fails at start-up with a site key of %j (D-226)', (siteKey) => {
    expect(() => render(undefined, siteKey)).toThrow('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
    expect(widget.props).toBeUndefined();
  });

  it('fails without the CSP nonce', () => {
    expect(() => render(undefined, SITE_KEY, '')).toThrow('CSP nonce');
  });

  it('renders the widget container and nothing else: no text, no hidden field, no inline style', () => {
    const { html } = render();
    expect(html).toMatch(/^<div id="[^"]+"><\/div>$/);
  });

  it('loads Cloudflare’s script with the nonce, in the light theme, without a response field', () => {
    const { props } = render();
    expect(props.siteKey).toBe(SITE_KEY);
    expect(props.scriptOptions).toEqual({ nonce: NONCE });
    expect(props.options).toEqual({ theme: 'light', responseField: false });
  });

  it('gives the token to the form, and null when it expires or the check fails', () => {
    const tokens: (string | null)[] = [];
    const { props } = render((token) => tokens.push(token));
    props.onSuccess?.('token-1');
    props.onExpire?.('token-1');
    props.onSuccess?.('token-2');
    props.onError?.('110200');
    expect(tokens).toEqual(['token-1', null, 'token-2', null]);
  });

  it('gives each widget its own id', () => {
    const html = renderToStaticMarkup(
      <>
        <Turnstile siteKey={SITE_KEY} nonce={NONCE} onToken={() => undefined} />
        <Turnstile siteKey={SITE_KEY} nonce={NONCE} onToken={() => undefined} />
      </>,
    );
    const ids = [...html.matchAll(/id="([^"]+)"/g)].map((match) => match[1]);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
  });
});
