import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { Placeholder, VeryheardMark } from './index.ts';

describe('VeryheardMark', () => {
  it('is hidden from assistive technology and uses the inverse tokens', () => {
    const html = renderToStaticMarkup(<VeryheardMark />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('bg-bg-inverse');
    expect(html).toContain('text-text-inverse');
  });
});

describe('Placeholder', () => {
  it('renders one main landmark with the title as the only heading', () => {
    const html = renderToStaticMarkup(<Placeholder title="Veryheard console" line="The console is on its way." />);
    expect(html.match(/<main/g)).toHaveLength(1);
    expect(html.match(/<h[1-6]/g)).toEqual(['<h1']);
    expect(html).toContain('<h1 class="type-title text-text-primary">Veryheard console</h1>');
    expect(html).toContain('<p class="type-body text-text-secondary">The console is on its way.</p>');
  });
});
