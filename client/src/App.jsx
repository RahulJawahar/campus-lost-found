import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import BrowsePage from './pages/BrowsePage.jsx';
import NewItemPage from './pages/NewItemPage.jsx';
import ItemDetailPage from './pages/ItemDetailPage.jsx';
import EditItemPage from './pages/EditItemPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<BrowsePage />} />
        <Route path="items/new" element={<NewItemPage />} />
        <Route path="items/:id" element={<ItemDetailPage />} />
        <Route path="items/:id/edit" element={<EditItemPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
