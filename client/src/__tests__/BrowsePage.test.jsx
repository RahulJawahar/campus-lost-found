import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BrowsePage from '../pages/BrowsePage.jsx';

const jsonResponse = (body, status = 200) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }));

const item = {
  id: '6b1cfda9be2416cdb8fb3819',
  type: 'found',
  title: 'Student ID card',
  category: 'id-cards',
  location: 'Canteen',
  date: '2026-12-10T00:00:00.000Z',
  status: 'open',
};

function renderAt(url) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <BrowsePage />
    </MemoryRouter>,
  );
}

describe('BrowsePage', () => {
  test('loads items using the filters in the URL', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      url.endsWith('/stats')
        ? jsonResponse({ lost: { open: 2, resolved: 0 }, found: { open: 1, resolved: 3 } })
        : jsonResponse({ items: [item], page: 1, limit: 12, total: 1, totalPages: 1 }),
    );

    renderAt('/?type=found&q=card');

    expect(await screen.findByRole('link', { name: 'Student ID card' })).toHaveAttribute('href', `/items/${item.id}`);
    expect(screen.getByText('1 item found')).toBeInTheDocument();
    expect(await screen.findByText('Reunited / resolved')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith('/api/items?type=found&q=card', expect.any(Object));
  });

  test('shows a friendly error when the API fails', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) =>
      url.endsWith('/stats')
        ? jsonResponse({ error: { message: 'down' } }, 500)
        : jsonResponse({ error: { message: 'Something went wrong. Please try again later.' } }, 500),
    );

    renderAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again later.');
  });

  test('shows a message when the server cannot be reached', async () => {
    vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));

    renderAt('/');

    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot reach the server');
  });
});
