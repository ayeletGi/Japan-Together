// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { forgetRetired } from '../src/lib/forgetRetired';
import { PREFIX } from '../src/lib/storage';

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('forgetting retired saved values', () => {
  it('clears the old hand-stamped book and keeps everything else', () => {
    localStorage.setItem(`${PREFIX}stampBook`, '["2026-11-04"]');
    localStorage.setItem(`${PREFIX}theme`, '"dark"');
    forgetRetired();
    expect(localStorage.getItem(`${PREFIX}stampBook`)).toBeNull();
    expect(localStorage.getItem(`${PREFIX}theme`)).toBe('"dark"');
  });

  it('does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(() => forgetRetired()).not.toThrow();
  });
});
