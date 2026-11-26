import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../src/core/sha256';

describe('sha256Hex', () => {
  it('matches the FIPS 180-4 vector for the empty string', () => {
    expect(sha256Hex('')).toBe(
      'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    );
  });

  it('matches the FIPS 180-4 vector for "abc"', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('handles multi-block input (56+ bytes crossing a padding boundary)', () => {
    expect(
      sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
    ).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
  });

  it('hashes unicode input deterministically', () => {
    const a = sha256Hex('RepoProof ✓');
    expect(a).toHaveLength(64);
    expect(sha256Hex('RepoProof ✓')).toBe(a);
    expect(sha256Hex('RepoProof x')).not.toBe(a);
  });
});
