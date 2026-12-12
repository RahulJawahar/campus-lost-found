import { Link } from 'react-router-dom';

/**
 * Owner controls for a report: edit/resolve/delete when this browser holds
 * the edit key, otherwise a form to enter the key.
 */
export default function OwnerActions({
  item,
  editKey,
  busy,
  keyInput,
  onKeyInputChange,
  onKeySubmit,
  onResolve,
  onDelete,
}) {
  const isOpen = item.status === 'open';

  if (!editKey) {
    return (
      <form className="card owner-actions" onSubmit={onKeySubmit}>
        <h2>Posted this report?</h2>
        <label className="field">
          <span>Enter the edit key you received to manage it</span>
          <input
            value={keyInput}
            onChange={(e) => onKeyInputChange(e.target.value)}
            placeholder="32-character key"
          />
        </label>
        <button type="submit" className="btn">
          Use key
        </button>
      </form>
    );
  }

  return (
    <div className="card owner-actions">
      <h2>Manage your report</h2>
      {isOpen ? (
        <div className="button-row">
          <Link to={`/items/${item.id}/edit`} className="btn">
            Edit
          </Link>
          <button type="button" className="btn btn-success" onClick={onResolve} disabled={busy}>
            Mark as {item.type === 'lost' ? 'found' : 'returned'}
          </button>
          <button type="button" className="btn btn-danger" onClick={onDelete} disabled={busy}>
            Delete
          </button>
        </div>
      ) : (
        <div className="button-row">
          <p className="muted">This report is resolved and can no longer be edited.</p>
          <button type="button" className="btn btn-danger" onClick={onDelete} disabled={busy}>
            Delete
          </button>
        </div>
      )}
    </div>
  );
}
