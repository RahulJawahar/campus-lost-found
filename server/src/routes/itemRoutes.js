const express = require('express');
const items = require('../controllers/itemController');
const validate = require('../middleware/validate');
const requireEditKey = require('../middleware/requireEditKey');
const {
  createItemSchema,
  updateItemSchema,
  listItemsQuerySchema,
  idParamSchema,
} = require('../validators/itemSchemas');

const router = express.Router();
const validId = validate(idParamSchema, 'params');

router.get('/', validate(listItemsQuerySchema, 'query'), items.listItems);
router.get('/stats', items.getStats); // must stay above "/:id"
router.get('/:id', validId, items.getItem);
router.post('/', validate(createItemSchema), items.createItem);
router.patch('/:id', validId, validate(updateItemSchema), requireEditKey, items.updateItem);
router.patch('/:id/resolve', validId, requireEditKey, items.resolveItem);
router.delete('/:id', validId, requireEditKey, items.deleteItem);

module.exports = router;
