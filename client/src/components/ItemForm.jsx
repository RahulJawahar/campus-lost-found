import { useState } from 'react';
import Alert from './Alert.jsx';
import { CATEGORIES, TYPES, todayISO, validateItem } from '../utils/itemRules.js';

const EMPTY = {
  type: 'lost',
  title: '',
  description: '',
  category: '',
  location: '',
  date: '',
  contactName: '',
  contactEmail: '',
};

/**
 * Form used for both "report" and "edit". It validates on submit, shows messages next to
 * each field, and also shows field errors returned by the server (e.g. if rules ever differ).
 * `onSubmit(values)` must return a promise; if it rejects with an ApiError the form shows it.
 */
export default function ItemForm({ initialValues, onSubmit, submitLabel = 'Submit', lockType = false }) {
  const [values, setValues] = useState({ ...EMPTY, ...initialValues });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (event) => {
    const { name, value } = event.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    // Clear a field's error as soon as the user edits it.
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setServerError(null);

    const found = validateItem(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit(values);
    } catch (err) {
      const fieldErrors = Object.fromEntries((err.details || []).filter((d) => d.field).map((d) => [d.field, d.message]));
      setErrors(fieldErrors);
      setServerError(err.message || 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  // Props shared by every input: name, value, change handler and accessibility wiring.
  const fieldProps = (name) => ({
    id: name,
    name,
    value: values[name],
    onChange: handleChange,
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `${name}-error` : undefined,
  });

  const errorFor = (name) =>
    errors[name] ? (
      <span className="field-error" id={`${name}-error`}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <form className="card item-form" onSubmit={handleSubmit} noValidate>
      {serverError && <Alert kind="error" title="Could not save">{serverError}</Alert>}

      <fieldset className="field" disabled={lockType}>
        <legend>I have…</legend>
        <div className="radio-row">
          {TYPES.map((t) => (
            <label key={t.value} className="radio">
              <input
                type="radio"
                name="type"
                value={t.value}
                checked={values.type === t.value}
                onChange={handleChange}
              />
              {t.value === 'lost' ? 'Lost something' : 'Found something'}
            </label>
          ))}
        </div>
        {errorFor('type')}
      </fieldset>

      <div className="field">
        <label htmlFor="title">Title *</label>
        <input {...fieldProps('title')} maxLength={80} placeholder="e.g. Black HP laptop charger" />
        {errorFor('title')}
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="category">Category *</label>
          <select {...fieldProps('category')}>
            <option value="">Choose…</option>
            {CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          {errorFor('category')}
        </div>
        <div className="field">
          <label htmlFor="date">Date {values.type === 'lost' ? 'lost' : 'found'} *</label>
          <input type="date" {...fieldProps('date')} max={todayISO()} />
          {errorFor('date')}
        </div>
      </div>

      <div className="field">
        <label htmlFor="location">Location *</label>
        <input {...fieldProps('location')} maxLength={100} placeholder="e.g. Library, 2nd floor" />
        {errorFor('location')}
      </div>

      <div className="field">
        <label htmlFor="description">Description</label>
        <textarea {...fieldProps('description')} rows={4} maxLength={500} placeholder="Colour, brand, marks…" />
        <span className="hint">{values.description.length}/500</span>
        {errorFor('description')}
      </div>

      <div className="form-row">
        <div className="field">
          <label htmlFor="contactName">Your name *</label>
          <input {...fieldProps('contactName')} maxLength={60} autoComplete="name" />
          {errorFor('contactName')}
        </div>
        <div className="field">
          <label htmlFor="contactEmail">Your email *</label>
          <input type="email" {...fieldProps('contactEmail')} maxLength={120} autoComplete="email" />
          {errorFor('contactEmail')}
        </div>
      </div>

      <button type="submit" className="btn btn-primary" disabled={submitting}>
        {submitting ? 'Saving…' : submitLabel}
      </button>
    </form>
  );
}
