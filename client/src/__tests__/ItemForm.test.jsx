import { describe, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ItemForm from '../components/ItemForm.jsx';
import { ApiError } from '../api/items.js';
import { todayISO } from '../utils/itemRules.js';

async function fillValidForm(user) {
  await user.type(screen.getByLabelText(/title/i), 'Blue water bottle');
  await user.selectOptions(screen.getByLabelText(/category/i), 'accessories');
  await user.type(screen.getByLabelText(/date lost/i), todayISO());
  await user.type(screen.getByLabelText(/location/i), 'Basketball court');
  await user.type(screen.getByLabelText(/your name/i), 'Rahul J');
  await user.type(screen.getByLabelText(/your email/i), 'rahul@example.edu');
}

describe('ItemForm', () => {
  test('shows field errors and does not submit an empty form', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<ItemForm onSubmit={onSubmit} submitLabel="Post report" />);

    await user.click(screen.getByRole('button', { name: 'Post report' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Title is required')).toBeInTheDocument();
    expect(screen.getByText('Please choose a category')).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveAttribute('aria-invalid', 'true');
  });

  test('submits the entered values when valid', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(<ItemForm onSubmit={onSubmit} submitLabel="Post report" />);

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Post report' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit.mock.calls[0][0]).toMatchObject({
      type: 'lost',
      title: 'Blue water bottle',
      category: 'accessories',
      contactEmail: 'rahul@example.edu',
    });
  });

  test('shows the server error message and per-field details', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockRejectedValue(
      new ApiError('Validation failed', 400, [{ field: 'contactEmail', message: 'Contact email must be a valid email address' }]),
    );
    render(<ItemForm onSubmit={onSubmit} submitLabel="Post report" />);

    await fillValidForm(user);
    await user.click(screen.getByRole('button', { name: 'Post report' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('Contact email must be a valid email address')).toBeInTheDocument();
  });
});
