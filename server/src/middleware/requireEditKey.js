const { Item } = require('../models/Item');
const ApiError = require('../utils/ApiError');
const { isValidEditKey } = require('../utils/editKey');

/**
 * Loads the item from :id and checks the X-Edit-Key header against its stored hash.
 * 401 = no key sent, 403 = wrong key, 404 = no such item.
 * On success the loaded document is available as req.item.
 */
async function requireEditKey(req, _res, next) {
  const key = req.get('X-Edit-Key');
  if (!key) throw new ApiError(401, 'Edit key is required to change this item');

  const item = await Item.findById(req.validated.params.id).select('+editKeyHash');
  if (!item) throw ApiError.notFound('Item not found');
  if (!isValidEditKey(key, item.editKeyHash)) throw ApiError.forbidden('Edit key is incorrect');

  req.item = item;
  next();
}

module.exports = requireEditKey;
