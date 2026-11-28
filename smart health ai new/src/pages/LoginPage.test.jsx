import { describe, expect, it } from 'vitest';
import { safeNextPath } from './LoginPage.jsx';

describe('login redirect validation', () => {
  it('accepts only same-app relative paths', () => {
    expect(safeNextPath({ state: { from: { pathname: '/models' } } })).toBe('/models');
  });

  it('rejects login loops and protocol-relative destinations', () => {
    expect(safeNextPath({ state: { from: { pathname: '/login' } } })).toBe('/');
    expect(safeNextPath({ state: { from: { pathname: '//evil.example' } } })).toBe('/');
  });

  it('falls back for missing or malformed state', () => {
    expect(safeNextPath(null)).toBe('/');
    expect(safeNextPath({ state: { from: 'https://evil.example' } })).toBe('/');
  });
});
