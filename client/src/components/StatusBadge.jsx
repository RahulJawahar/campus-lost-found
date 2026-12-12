/** Shows "Lost"/"Found" and, if resolved, a "Resolved" badge. */
export default function StatusBadge({ type, status }) {
  return (
    <span className="badges">
      <span className={`badge badge-${type}`}>{type === 'lost' ? 'Lost' : 'Found'}</span>
      {status === 'resolved' && <span className="badge badge-resolved">Resolved</span>}
    </span>
  );
}
