import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { RegisterForm } from './register-form';

const { register } = vi.hoisted(() => ({ register: vi.fn() }));
vi.mock('@/components/auth-provider', () => ({ useAuth: () => ({ register }) }));

describe('RegisterForm', () => {
  beforeEach(() => {
    register.mockReset();
  });

  it('shows the fields, the password hint and a link to the login page', () => {
    render(<RegisterForm />);

    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
  });

  it('calls register with name, email and password', async () => {
    register.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText('Name'), 'Alice');
    await user.type(screen.getByLabelText('Email'), 'alice@example.com');
    await user.type(screen.getByLabelText('Password'), 'correct-horse');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(register).toHaveBeenCalledWith('Alice', 'alice@example.com', 'correct-horse');
  });

  it("shows the server's validation message under the password field", async () => {
    register.mockRejectedValue(
      new ApiError(400, 'Validation failed', [
        { path: 'password', message: 'Password must be at least 8 characters' },
      ]),
    );
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText('Password'), 'short');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByText('Password must be at least 8 characters')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true');
  });

  it("shows 'email already exists' as a general message", async () => {
    register.mockRejectedValue(new ApiError(409, 'An account with this email already exists'));
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'An account with this email already exists',
    );
  });
});
