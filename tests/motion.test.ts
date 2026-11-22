import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { filesIn } from './sourceFiles';

/** A loop that never stops: in CSS, an inline style, an SVG <animate> or the Web Animations API. */
const ENDLESS =
  /\banimation(-iteration-count|IterationCount)?\s*:[^;,}]*\binfinite\b|repeatCount=["']indefinite|iterations\s*:\s*Infinity/;

describe('motion', () => {
  it('spots each kind of endless loop', () => {
    expect(ENDLESS.test('.a {\n  animation: drift 18s ease-in-out infinite alternate;\n}')).toBe(
      true,
    );
    expect(ENDLESS.test('.a { animation-iteration-count: infinite; }')).toBe(true);
    expect(ENDLESS.test("style={{ animation: 'spin 1s linear infinite' }}")).toBe(true);
    expect(ENDLESS.test('<animate repeatCount="indefinite" />')).toBe(true);
    expect(ENDLESS.test('el.animate(frames, { iterations: Infinity })')).toBe(true);
    expect(ENDLESS.test('.a { animation: page-in 0.3s ease-out backwards; }')).toBe(false);
  });

  // Anything that moves for ever makes the phone redraw every frosted card on every frame, which
  // froze day changes on an Android phone; animations play once and stop.
  it('has no endless animation', () => {
    const endless = filesIn('src').filter(
      (path) => /\.(css|tsx?)$/.test(path) && ENDLESS.test(readFileSync(path, 'utf8')),
    );
    expect(endless).toEqual([]);
  });
});
