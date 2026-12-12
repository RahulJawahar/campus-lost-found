// Field options and validation rules. They mirror server/src/validators/itemSchemas.js:
// the client checks first for fast feedback, the server checks again because clients can't be trusted.

export const TYPES = [
  { value: 'lost', label: 'Lost' },
  { value: 'found', label: 'Found' },
];

export const CATEGORIES = [
  { value: 'electronics', label: 'Electronics' },
  { value: 'books', label: 'Books & notes' },
  { value: 'id-cards', label: 'ID cards' },
  { value: 'keys', label: 'Keys' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'bags', label: 'Bags' },
  { value: 'accessories', label: 'Accessories' },
  { value: 'other', label: 'Other' },
];

export const categoryLabel = (value) => CATEGORIES.find((c) => c.value === value)?.label ?? value;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Today's date as YYYY-MM-DD in the user's own time zone. */
export function todayISO(now = new Date()) {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function lengthError(value, label, min, max) {
  const text = (value ?? '').trim();
  if (min && text.length === 0) return `${label} is required`;
  if (min && text.length < min) return `${label} must be at least ${min} characters`;
  if (text.length > max) return `${label} must be at most ${max} characters`;
  return null;
}

/**
 * Returns an object of { field: message } for every invalid field (empty object = valid).
 * `now` is a parameter so tests can fix the current date.
 */
export function validateItem(values, now = new Date()) {
  const errors = {};
  const add = (field, message) => {
    if (message) errors[field] = message;
  };

  if (!TYPES.some((t) => t.value === values.type)) add('type', 'Choose whether the item was lost or found');
  add('title', lengthError(values.title, 'Title', 3, 80));
  add('description', lengthError(values.description, 'Description', 0, 500));
  if (!CATEGORIES.some((c) => c.value === values.category)) add('category', 'Please choose a category');
  add('location', lengthError(values.location, 'Location', 2, 100));

  if (!values.date) {
    add('date', 'Date is required');
  } else if (values.date > todayISO(now)) {
    add('date', 'Date cannot be in the future');
  } else {
    const yearAgo = todayISO(new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000));
    if (values.date < yearAgo) add('date', 'Date must be within the last year');
  }

  add('contactName', lengthError(values.contactName, 'Contact name', 2, 60));
  const email = (values.contactEmail ?? '').trim();
  if (!email) add('contactEmail', 'Contact email is required');
  else if (!EMAIL_RE.test(email) || email.length > 120) add('contactEmail', 'Enter a valid email address');

  return errors;
}
