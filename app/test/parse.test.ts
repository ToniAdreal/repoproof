import { describe, expect, it } from 'vitest';
import { parseInput } from '../src/core/parse';

describe('parseInput', () => {
  it('parses owner/repo as GitHub', () => {
    expect(parseInput('react/react')).toEqual({ kind: 'github', id: 'react/react' });
    expect(parseInput('  expressjs/express  ')).toEqual({ kind: 'github', id: 'expressjs/express' });
  });

  it('parses a full GitHub URL', () => {
    expect(parseInput('https://github.com/facebook/react')).toEqual({ kind: 'github', id: 'facebook/react' });
    expect(parseInput('https://github.com/facebook/react.git')).toEqual({ kind: 'github', id: 'facebook/react' });
    expect(parseInput('github.com/facebook/react/tree/main')).toEqual({ kind: 'github', id: 'facebook/react' });
  });

  it('parses bare and prefixed npm names', () => {
    expect(parseInput('lodash')).toEqual({ kind: 'npm', id: 'lodash' });
    expect(parseInput('npm:zod')).toEqual({ kind: 'npm', id: 'zod' });
    expect(parseInput('@types/node')).toEqual({ kind: 'npm', id: '@types/node' });
    expect(parseInput('npm:@scope/pkg')).toEqual({ kind: 'npm', id: '@scope/pkg' });
  });

  it('parses an npmjs.com package URL', () => {
    expect(parseInput('https://www.npmjs.com/package/react')).toEqual({ kind: 'npm', id: 'react' });
    expect(parseInput('https://www.npmjs.com/package/@types/node')).toEqual({ kind: 'npm', id: '@types/node' });
  });

  it('rejects unusable input', () => {
    expect(parseInput('')).toBeNull();
    expect(parseInput('   ')).toBeNull();
    expect(parseInput('not a source!!')).toBeNull();
    expect(parseInput('a/b/c')).toBeNull();
  });
});
