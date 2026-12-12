import { useNavigate } from 'react-router-dom';
import { createItem } from '../api/items.js';
import ItemForm from '../components/ItemForm.jsx';
import { saveEditKey } from '../utils/editKeys.js';

export default function NewItemPage() {
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    const { item, editKey } = await createItem(values);
    saveEditKey(item.id, editKey);
    navigate(`/items/${item.id}`, { state: { created: true } });
  };

  return (
    <section className="narrow">
      <h1>Report a lost or found item</h1>
      <p className="muted">Fields marked * are required. Your email is shown so people can contact you.</p>
      <ItemForm onSubmit={handleSubmit} submitLabel="Post report" />
    </section>
  );
}
