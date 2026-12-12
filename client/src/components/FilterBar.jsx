import { useState } from 'react';
import { CATEGORIES, TYPES } from '../utils/itemRules.js';

/**
 * Search box + dropdown filters. `filters` comes from the URL; `onChange` receives
 * the fields to change. The search text is only applied on submit, not every keystroke.
 */
export default function FilterBar({ filters, onChange }) {
  const [q, setQ] = useState(filters.q || '');

  const handleSubmit = (event) => {
    event.preventDefault();
    onChange({ q: q.trim() });
  };

  return (
    <form className="filters card" onSubmit={handleSubmit} role="search">
      <label className="field grow">
        <span>Search</span>
        <input
          type="search"
          value={q}
          maxLength={100}
          placeholder="e.g. charger, library, ID card"
          onChange={(e) => setQ(e.target.value)}
        />
      </label>
      <label className="field">
        <span>Type</span>
        <select value={filters.type || ''} onChange={(e) => onChange({ type: e.target.value })}>
          <option value="">All</option>
          {TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Category</span>
        <select value={filters.category || ''} onChange={(e) => onChange({ category: e.target.value })}>
          <option value="">All</option>
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Status</span>
        <select value={filters.status || 'open'} onChange={(e) => onChange({ status: e.target.value })}>
          <option value="open">Open</option>
          <option value="resolved">Resolved</option>
          <option value="all">All</option>
        </select>
      </label>
      <button type="submit" className="btn btn-primary">
        Search
      </button>
    </form>
  );
}
