import { describe, expect, test } from 'vitest';
import { todayISO, validateItem } from '../utils/itemRules.js';

const NOW = new Date('2026-12-12T10:00:00');

const valid = {
  type: 'lost',
  title: 'Black charger',
  description: '',
  category: 'electronics',
  location: 'Library',
  date: '2026-12-10',
  contactName: 'Rahul',
  contactEmail: 'rahul@example.edu',
};

describe('validateItem', () => {
  test('accepts a valid item', () => {
    expect(validateItem(valid, NOW)).toEqual({});
  });

  test('reports every missing required field', () => {
    const errors = validateItem({ type: '', title: '', category: '', location: '', date: '', contactName: '', contactEmail: '' }, NOW);
    expect(Object.keys(errors).sort()).toEqual(
      ['category', 'contactEmail', 'contactName', 'date', 'location', 'title', 'type'].sort(),
    );
  });

  test('checks lengths after trimming spaces', () => {
    expect(validateItem({ ...valid, title: '  ab  ' }, NOW).title).toMatch(/at least 3/);
    expect(validateItem({ ...valid, description: 'x'.repeat(501) }, NOW).description).toMatch(/at most 500/);
  });

  test('rejects bad emails', () => {
    expect(validateItem({ ...valid, contactEmail: 'rahul@' }, NOW).contactEmail).toBe('Enter a valid email address');
  });

  test('rejects future dates and dates older than a year, accepts today', () => {
    expect(validateItem({ ...valid, date: '2026-12-13' }, NOW).date).toBe('Date cannot be in the future');
    expect(validateItem({ ...valid, date: '2025-11-01' }, NOW).date).toBe('Date must be within the last year');
    expect(validateItem({ ...valid, date: todayISO(NOW) }, NOW).date).toBeUndefined();
  });
});
