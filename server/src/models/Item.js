const mongoose = require('mongoose');

const ITEM_TYPES = ['lost', 'found'];
const CATEGORIES = ['electronics', 'books', 'id-cards', 'keys', 'clothing', 'bags', 'accessories', 'other'];
const STATUSES = ['open', 'resolved'];

const itemSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ITEM_TYPES, required: true },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
    category: { type: String, enum: CATEGORIES, required: true },
    location: { type: String, required: true, trim: true, maxlength: 100 },
    date: { type: Date, required: true }, // when the item was lost or found
    contactName: { type: String, required: true, trim: true, maxlength: 60 },
    contactEmail: { type: String, required: true, trim: true, lowercase: true, maxlength: 120 },
    status: { type: String, enum: STATUSES, default: 'open' },
    resolvedAt: { type: Date, default: null },
    // Hash of the poster's edit key. select:false keeps it out of every query result.
    editKeyHash: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.editKeyHash;
        return ret;
      },
    },
  },
);

// Supports the common "browse open items of a type, newest first" query.
itemSchema.index({ status: 1, type: 1, date: -1 });

const Item = mongoose.model('Item', itemSchema);

module.exports = { Item, ITEM_TYPES, CATEGORIES, STATUSES };
