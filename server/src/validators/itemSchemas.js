const { z } = require('zod');
const { ITEM_TYPES, CATEGORIES, STATUSES } = require('../models/Item');

const DAY_MS = 24 * 60 * 60 * 1000;

// Fields shared by "create" and "update". No defaults here on purpose: a default
// inside a partial (update) schema would silently overwrite stored values.
const itemFields = {
  type: z.enum(ITEM_TYPES, { error: 'Type must be "lost" or "found"' }),
  title: z
    .string({ error: 'Title is required' })
    .trim()
    .min(3, 'Title must be at least 3 characters')
    .max(80, 'Title must be at most 80 characters'),
  description: z.string().trim().max(500, 'Description must be at most 500 characters'),
  category: z.enum(CATEGORIES, { error: 'Please choose a valid category' }),
  location: z
    .string({ error: 'Location is required' })
    .trim()
    .min(2, 'Location must be at least 2 characters')
    .max(100, 'Location must be at most 100 characters'),
  date: z.coerce
    .date({ error: 'Date must be a valid date' })
    // One day of slack so "today" is accepted in every time zone.
    .refine((d) => d.getTime() <= Date.now() + DAY_MS, 'Date cannot be in the future')
    .refine((d) => d.getTime() >= Date.now() - 365 * DAY_MS, 'Date must be within the last year'),
  contactName: z
    .string({ error: 'Contact name is required' })
    .trim()
    .min(2, 'Contact name must be at least 2 characters')
    .max(60, 'Contact name must be at most 60 characters'),
  contactEmail: z
    .string({ error: 'Contact email is required' })
    .trim()
    .toLowerCase()
    .max(120, 'Contact email is too long')
    .pipe(z.email('Contact email must be a valid email address')),
};

const createItemSchema = z.strictObject({
  ...itemFields,
  description: itemFields.description.optional().default(''),
});

// Every field optional, but at least one must be present. "type" and "status"
// cannot be changed here (status changes go through the resolve endpoint).
const { type: _type, ...editableFields } = itemFields;
const updateItemSchema = z
  .strictObject(editableFields)
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Provide at least one field to update');

const listItemsQuerySchema = z.object({
  type: z.enum(ITEM_TYPES).optional(),
  category: z.enum(CATEGORIES).optional(),
  status: z.enum([...STATUSES, 'all']).default('open'),
  q: z.string().trim().max(100, 'Search text is too long').optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

const idParamSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid item id'),
});

module.exports = { createItemSchema, updateItemSchema, listItemsQuerySchema, idParamSchema };
