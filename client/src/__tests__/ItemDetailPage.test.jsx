import { beforeEach, describe, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ItemDetailPage from '../pages/ItemDetailPage.jsx';

const jsonResponse = (body, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const item = {
  id: '6b1cfda9be2416cdb8fb3819',
  type: 'lost',
  title: 'Wireless earbuds',
  category: 'electronics',
  location: 'Library',
  date: '2026-12-10T00:00:00.000Z',
  status: 'open',
  contactName: 'Rahul J',
  contactEmail: 'rahul@example.edu',
};

const resolvedItem = { ...item, status: 'resolved', resolvedAt: '2026-12-11T00:00:00.000Z' };
const editKey = 'test-owner-edit-key';

function storeEditKey() {
  localStorage.setItem('clf.editKeys', JSON.stringify({ [item.id]: editKey }));
}

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={[`/items/${item.id}`]}>
      <Routes>
        <Route path="/items/:id" element={<ItemDetailPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('ItemDetailPage', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test('shows Edit, Mark as found and Delete when this browser holds the edit key', async () => {
    storeEditKey();
    vi.spyOn(globalThis, 'fetch').mockImplementation(() => jsonResponse(item));

    renderDetail();

    expect(await screen.findByRole('heading', { name: item.title })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute('href', `/items/${item.id}/edit`);
    expect(screen.getByRole('button', { name: 'Mark as found' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  test('Mark as found sends PATCH /resolve with the edit key and shows the success message', async () => {
    storeEditKey();
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) =>
      options?.method === 'PATCH' ? jsonResponse(resolvedItem) : jsonResponse(item),
    );

    renderDetail();

    fireEvent.click(await screen.findByRole('button', { name: 'Mark as found' }));

    expect(await screen.findByText('Marked as resolved. Thanks for closing the loop!')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/items/${item.id}/resolve`,
      expect.objectContaining({
        method: 'PATCH',
        headers: expect.objectContaining({ 'X-Edit-Key': editKey }),
      }),
    );
  });

  test('a 403 on resolve shows the error and removes the edit key from localStorage', async () => {
    storeEditKey();
    vi.spyOn(globalThis, 'fetch').mockImplementation((url, options) =>
      options?.method === 'PATCH'
        ? jsonResponse({ error: { message: 'Edit key is incorrect' } }, 403)
        : jsonResponse(item),
    );

    renderDetail();

    fireEvent.click(await screen.findByRole('button', { name: 'Mark as found' }));

    expect(await screen.findByText('Edit key is incorrect')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('clf.editKeys') ?? '{}')).not.toHaveProperty(item.id);
    expect(screen.queryByRole('button', { name: 'Mark as found' })).not.toBeInTheDocument();
  });

  test('shows Item not found when the initial load returns 404', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(() =>
      jsonResponse({ error: { message: 'Item not found' } }, 404),
    );

    renderDetail();

    expect(await screen.findByRole('alert')).toHaveTextContent('Item not found');
    expect(screen.getByText('It may have been deleted.')).toBeInTheDocument();
  });
});
