import { normalizeLicensePlate } from './license-plate.js';

describe('normalizeLicensePlate', () => {
  it.each([
    ['aa123bb', 'AA-123-BB'],
    [' AA 123 BB ', 'AA-123-BB'],
    ['AA-123-BB', 'AA-123-BB'],
    ['123abc75', '123 ABC 75'],
    ['123-ABC-75', '123 ABC 75'],
    ['12 ab 2a', '12 AB 2A'],
    ['1 A 971', '1 A 971'],
    ['B-MW 1234', 'BMW1234'],
    ['--', ''],
  ])('should turn "%s" into "%s"', (value, expected) => {
    expect(normalizeLicensePlate(value)).toBe(expected);
  });
});
