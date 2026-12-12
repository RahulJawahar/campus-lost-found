import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import { getStats, listItems } from '../api/items.js';
import Alert from '../components/Alert.jsx';
import FilterBar from '../components/FilterBar.jsx';
import ItemCard from '../components/ItemCard.jsx';
import Pagination from '../components/Pagination.jsx';
import StatsBar from '../components/StatsBar.jsx';

const FILTER_KEYS = ['q', 'type', 'category', 'status', 'page'];

export default function BrowsePage() {
  // Filters live in the URL (?type=lost&q=charger) so a search can be bookmarked or shared.
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, searchParams.get(k) || '']));
  const queryString = searchParams.toString();

  const location = useLocation();
  const flash = location.state?.message;

  const [data, setData] = useState(null);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false; // stops an old, slow response from overwriting a newer one
    setLoading(true);
    setError(null);
    listItems(Object.fromEntries(new URLSearchParams(queryString)))
      .then((result) => !ignore && setData(result))
      .catch((err) => !ignore && setError(err.message))
      .finally(() => !ignore && setLoading(false));
    return () => {
      ignore = true;
    };
  }, [queryString]);

  useEffect(() => {
    getStats()
      .then(setStats)
      .catch(() => setStats(null)); // stats are optional; the list still works without them
  }, []);

  const updateFilters = (changes) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!('page' in changes)) next.delete('page'); // new filters start at page 1
    setSearchParams(next);
  };

  return (
    <section>
      <div className="page-intro">
        <h1>Lost something on campus? Found something?</h1>
        <p>Search reports from other students, or post your own in under a minute.</p>
      </div>

      {flash && <Alert kind="success">{flash}</Alert>}
      <StatsBar stats={stats} />
      <FilterBar key={filters.q} filters={filters} onChange={updateFilters} />

      {error && <Alert kind="error" title="Could not load items">{error}</Alert>}
      {loading && !data && <p className="muted">Loading items…</p>}

      {data && !error && (
        <>
          <p className="muted result-count" aria-live="polite">
            {data.total === 0 ? 'No items match your search.' : `${data.total} item${data.total === 1 ? '' : 's'} found`}
          </p>
          {data.total === 0 ? (
            <div className="empty card">
              <p>Nothing here yet.</p>
              <Link to="/items/new" className="btn btn-primary">
                Report an item
              </Link>
            </div>
          ) : (
            <div className="grid">
              {data.items.map((item) => (
                <ItemCard key={item.id} item={item} />
              ))}
            </div>
          )}
          <Pagination
            page={data.page}
            totalPages={data.totalPages}
            onPageChange={(page) => updateFilters({ page: String(page) })}
          />
        </>
      )}
    </section>
  );
}
