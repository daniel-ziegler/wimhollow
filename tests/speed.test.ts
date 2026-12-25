import { describe, expect, test } from 'vitest';
import { chipKind, holdsBack, paceOf, type Picture } from '../src/client/speed';

const pictures = (n: number, gap: number, code: number, chip: number | null): Picture[] => Array.from({ length: n }, () => ({ gap, code, chip }));

describe('the frame rate', () => {
  test('counts pictures by the time they took, not by their average rate', () => {
    // Half a second at 100 a second, and half a second at 10.
    const pace = paceOf([...pictures(50, 10, 2, 5), ...pictures(5, 100, 2, 5)]);
    expect(pace.rate).toBeCloseTo(55);
    expect(pace).toMatchObject({ usual: 10, slow: 100, worst: 100, stutters: 5, code: 2, chip: 5 });
  });
  test('knows nothing without pictures', () => {
    expect(paceOf([])).toEqual({ rate: 0, usual: 0, slow: 0, worst: 0, code: 0, chip: null, stutters: 0 });
    expect(holdsBack(paceOf([]))).toBe('nothing measured yet');
  });
  test('uses the chip’s time from the pictures that have one', () => {
    expect(paceOf([...pictures(3, 20, 2, null), ...pictures(2, 20, 2, 18)]).chip).toBe(18);
  });
  test('says what holds it back', () => {
    expect(holdsBack(paceOf(pictures(9, 30, 4, 28)))).toBe('the graphics chip');
    expect(holdsBack(paceOf(pictures(9, 30, 28, 4)))).toBe('the game’s own code');
    expect(holdsBack(paceOf(pictures(9, 16.7, 4, 5)))).toContain('screen’s own limit');
    expect(holdsBack(paceOf(pictures(9, 30, 4, null)))).toContain('probably the graphics chip');
    expect(holdsBack(paceOf(pictures(9, 16.7, 4, null)))).toContain('screen’s own limit');
  });
});

test('tells what kind of graphics chip a name means', () => {
  const kinds = {
    software: ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)', 'llvmpipe (LLVM 17.0.6, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)'],
    'built-in': ['ANGLE (Intel, Intel(R) UHD Graphics 620 (0x00005917) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Arc(TM) Graphics (0x00007D55) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon 780M Graphics (0x000015BF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon(TM) Vega 8 Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'],
    other: ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (AMD, AMD Radeon RX 6600M (0x000073FF) Direct3D11 vs_5_0 ps_5_0, D3D11)', 'ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics (0x000056A0) Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)', 'Adreno (TM) 740', 'Apple GPU'],
  } as const;
  for (const [kind, names] of Object.entries(kinds)) for (const name of names) expect([name, chipKind(name)]).toEqual([name, kind]);
});
