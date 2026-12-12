const { Item, ITEM_TYPES } = require('../models/Item');
const ApiError = require('../utils/ApiError');
const { generateEditKey, hashEditKey } = require('../utils/editKey');

// Escape regex special characters so user search text is matched literally.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/items
async function listItems(req, res) {
  const { type, category, status, q, page, limit } = req.validated.query;

  const filter = {};
  if (type) filter.type = type;
  if (category) filter.category = category;
  if (status !== 'all') filter.status = status;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ title: pattern }, { description: pattern }, { location: pattern }];
  }

  const [items, total] = await Promise.all([
    // The list never shows contact details, so don't hand every poster's email to scrapers.
    Item.find(filter)
      .select('-contactEmail')
      .sort({ date: -1, createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Item.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, totalPages: Math.ceil(total / limit) });
}

// GET /api/items/stats
async function getStats(_req, res) {
  const rows = await Item.aggregate([
    { $group: { _id: { type: '$type', status: '$status' }, count: { $sum: 1 } } },
  ]);

  const stats = {};
  for (const type of ITEM_TYPES) stats[type] = { open: 0, resolved: 0 };
  for (const { _id: key, count } of rows) {
    // Skip rows with unexpected values (e.g. documents inserted outside the API).
    if (stats[key.type] && key.status in stats[key.type]) stats[key.type][key.status] = count;
  }

  res.json(stats);
}

// GET /api/items/:id
async function getItem(req, res) {
  const item = await Item.findById(req.validated.params.id);
  if (!item) throw ApiError.notFound('Item not found');
  res.json(item);
}

// POST /api/items
async function createItem(req, res) {
  const editKey = generateEditKey();
  const item = await Item.create({ ...req.validated.body, editKeyHash: hashEditKey(editKey) });

  // The plain edit key is returned exactly once; the server keeps only its hash.
  res.status(201).location(`/api/items/${item.id}`).json({ item, editKey });
}

// Updates below are conditional on { status: 'open' } inside ONE database operation, so two
// requests arriving together can't both pass a "still open?" check (no check-then-save race).

// PATCH /api/items/:id   (requires X-Edit-Key; req.item is loaded by requireEditKey)
async function updateItem(req, res) {
  const updated = await Item.findOneAndUpdate(
    { _id: req.item._id, status: 'open' },
    { $set: req.validated.body },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) throw ApiError.conflict('Resolved items can no longer be edited');
  res.json(updated);
}

// PATCH /api/items/:id/resolve   (requires X-Edit-Key)
async function resolveItem(req, res) {
  const resolved = await Item.findOneAndUpdate(
    { _id: req.item._id, status: 'open' },
    { $set: { status: 'resolved', resolvedAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!resolved) throw ApiError.conflict('Item is already resolved');
  res.json(resolved);
}

// DELETE /api/items/:id   (requires X-Edit-Key)
async function deleteItem(req, res) {
  await req.item.deleteOne();
  res.status(204).end();
}

module.exports = { listItems, getStats, getItem, createItem, updateItem, resolveItem, deleteItem };
