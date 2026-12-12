const { generateEditKey, hashEditKey, isValidEditKey } = require('../src/utils/editKey');

describe('edit key helpers', () => {
  test('generates distinct 32-character hex keys', () => {
    const a = generateEditKey();
    const b = generateEditKey();
    expect(a).toMatch(/^[a-f0-9]{32}$/);
    expect(a).not.toBe(b);
  });

  test('accepts the right key and rejects others', () => {
    const key = generateEditKey();
    const hash = hashEditKey(key);
    expect(isValidEditKey(key, hash)).toBe(true);
    expect(isValidEditKey(generateEditKey(), hash)).toBe(false);
    expect(isValidEditKey(undefined, hash)).toBe(false);
    expect(isValidEditKey(key, undefined)).toBe(false);
  });
});
