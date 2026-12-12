import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { deleteItem, getItem, resolveItem } from '../api/items.js';
import Alert from '../components/Alert.jsx';
import OwnerActions from '../components/OwnerActions.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { forgetEditKey, getEditKey, saveEditKey } from '../utils/editKeys.js';
import { categoryLabel } from '../utils/itemRules.js';
import { formatItemDate, formatTimestamp } from '../utils/format.js';

export default function ItemDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();

  const [item, setItem] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [editKey, setEditKey] = useState(() => getEditKey(id));
  const [keyInput, setKeyInput] = useState('');
  // One-off banner: starts from the page we came from ("created"/"updated") and is replaced by later actions.
  const [flash, setFlash] = useState(() => location.state ?? {});

  useEffect(() => {
    let ignore = false;
    getItem(id)
      .then((data) => !ignore && setItem(data))
      .catch((err) => !ignore && setLoadError(err));
    return () => {
      ignore = true;
    };
  }, [id]);

  // Runs an owner action and turns a rejected key (403) into a clear message.
  const runOwnerAction = async (action) => {
    setActionError(null);
    setFlash({});
    setBusy(true);
    try {
      await action();
    } catch (err) {
      if (err.status === 403) {
        forgetEditKey(id);
        setEditKey(null);
      }
      setActionError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleResolve = () =>
    runOwnerAction(async () => {
      setItem(await resolveItem(id, editKey));
      setFlash({ resolved: true });
    });

  const handleDelete = () => {
    if (!window.confirm('Delete this report permanently?')) return;
    runOwnerAction(async () => {
      await deleteItem(id, editKey);
      forgetEditKey(id);
      navigate('/', { state: { message: 'Your report was deleted.' } });
    });
  };

  const handleKeySubmit = (event) => {
    event.preventDefault();
    const key = keyInput.trim();
    if (!key) return;
    saveEditKey(id, key);
    setEditKey(key);
    setKeyInput('');
  };

  if (loadError) {
    return (
      <section className="narrow">
        <Alert kind="error" title={loadError.status === 404 ? 'Item not found' : 'Could not load item'}>
          {loadError.status === 404 ? 'It may have been deleted.' : loadError.message}
        </Alert>
        <Link to="/">← Back to all items</Link>
      </section>
    );
  }
  if (!item) return <p className="muted">Loading…</p>;

  return (
    <section className="narrow">
      <Link to="/" className="back-link">
        ← Back to all items
      </Link>

      {flash.created && editKey && (
        <Alert kind="success" title="Your report is live!">
          This browser remembers your edit key, so you can edit or close the report later. Keep a copy in case you
          switch devices: <code className="edit-key">{editKey}</code>
        </Alert>
      )}
      {flash.updated && <Alert kind="success">Changes saved.</Alert>}
      {flash.resolved && <Alert kind="success">Marked as resolved. Thanks for closing the loop!</Alert>}
      {actionError && <Alert kind="error">{actionError}</Alert>}

      <article className="card detail">
        <StatusBadge type={item.type} status={item.status} />
        <h1>{item.title}</h1>
        <dl className="detail-list">
          <dt>Category</dt>
          <dd>{categoryLabel(item.category)}</dd>
          <dt>{item.type === 'lost' ? 'Lost on' : 'Found on'}</dt>
          <dd>{formatItemDate(item.date)}</dd>
          <dt>Location</dt>
          <dd>{item.location}</dd>
          {item.description && (
            <>
              <dt>Description</dt>
              <dd className="pre-wrap">{item.description}</dd>
            </>
          )}
          <dt>Contact</dt>
          <dd>
            {item.contactName} · <a href={`mailto:${item.contactEmail}`}>{item.contactEmail}</a>
          </dd>
          {item.resolvedAt && (
            <>
              <dt>Resolved on</dt>
              <dd>{formatTimestamp(item.resolvedAt)}</dd>
            </>
          )}
        </dl>
      </article>

      <OwnerActions
        item={item}
        editKey={editKey}
        busy={busy}
        keyInput={keyInput}
        onKeyInputChange={setKeyInput}
        onKeySubmit={handleKeySubmit}
        onResolve={handleResolve}
        onDelete={handleDelete}
      />
    </section>
  );
}
