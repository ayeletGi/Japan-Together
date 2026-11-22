import { describe, expect, it } from 'vitest';
import { formatOriginal, formatShekels, formatYen, titleParts } from '../src/lib/money';

describe('money formats', () => {
  it('writes shekels the same way whether they are a cost in shekels or a total', () => {
    expect(formatOriginal(1234.5, 'ILS')).toBe(formatShekels(123450));
    expect(formatYen(1000)).toBe('¥1,000');
    expect(formatOriginal(12, 'USD')).toBe('$12.00');
  });
});

describe('titleParts', () => {
  it('splits a cost title at its first " · " only, so no part of it is lost', () => {
    expect(titleParts('Head Spa · לאילת בלבד')).toEqual({ name: 'Head Spa', detail: 'לאילת בלבד' });
    expect(titleParts('A · B · C')).toEqual({ name: 'A', detail: 'B · C' });
    expect(titleParts('Just a name')).toEqual({ name: 'Just a name' });
  });
});
