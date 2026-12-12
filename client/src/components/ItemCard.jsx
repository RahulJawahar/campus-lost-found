import { Link } from 'react-router-dom';
import StatusBadge from './StatusBadge.jsx';
import { categoryLabel } from '../utils/itemRules.js';
import { formatItemDate } from '../utils/format.js';

export default function ItemCard({ item }) {
  return (
    <article className={`card item-card ${item.status === 'resolved' ? 'is-resolved' : ''}`}>
      <StatusBadge type={item.type} status={item.status} />
      <h3 className="item-title">
        <Link to={`/items/${item.id}`}>{item.title}</Link>
      </h3>
      <p className="meta">
        <span>{categoryLabel(item.category)}</span>
        <span aria-hidden="true">·</span>
        <span>{formatItemDate(item.date)}</span>
      </p>
      <p className="location">📍 {item.location}</p>
    </article>
  );
}
