import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { getItem, updateItem } from '../api/items.js';
import Alert from '../components/Alert.jsx';
import ItemForm from '../components/ItemForm.jsx';
import { getEditKey } from '../utils/editKeys.js';
import { toDateInput } from '../utils/format.js';

// Only these fields may be sent in a PATCH (the server rejects unknown fields such as id or status).
const EDITABLE = ['title', 'description', 'category', 'location', 'date', 'contactName', 'contactEmail'];

export default function EditItemPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editKey = getEditKey(id);
  const [item, setItem] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    getItem(id)
      .then(setItem)
      .catch((err) => setError(err.message));
  }, [id]);

  if (!editKey) {
    return (
      <section className="narrow">
        <Alert kind="error">You need this report&apos;s edit key to change it.</Alert>
        <Link to={`/items/${id}`}>← Back to the item</Link>
      </section>
    );
  }
  if (error) return <Alert kind="error">{error}</Alert>;
  if (!item) return <p className="muted">Loading…</p>;

  const handleSubmit = async (values) => {
    const changes = Object.fromEntries(EDITABLE.map((field) => [field, values[field]]));
    await updateItem(id, changes, editKey);
    navigate(`/items/${id}`, { state: { updated: true } });
  };

  return (
    <section className="narrow">
      <Link to={`/items/${id}`} className="back-link">
        ← Back to the item
      </Link>
      <h1>Edit report</h1>
      <ItemForm
        initialValues={{ ...item, date: toDateInput(item.date) }}
        onSubmit={handleSubmit}
        submitLabel="Save changes"
        lockType
      />
    </section>
  );
}
