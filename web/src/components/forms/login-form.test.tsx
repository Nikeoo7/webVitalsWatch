import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { LoginForm } from './login-form';

// The form talks to the auth context. We replace it with a fake so we test ONLY the form.
const { login } = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock('@/components/auth-provider', () => ({ useAuth: () => ({ login }) }));

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Email'), 'alice@example.com');
  await user.type(screen.getByLabelText('Password'), 'correct-horse');
  await user.click(screen.getByRole('button', { name: 'Log in' }));
}

describe('LoginForm', () => {
  beforeEach(() => {
    login.mockReset();
  });

  it('shows the fields and a link to the register page', () => {
    render(<LoginForm />);

    expect(screen.getByLabelText('Email')).toBeInTheDocument();
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('calls login with what the user typed', async () => {
    login.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillAndSubmit(user);

    expect(login).toHaveBeenCalledTimes(1);
    expect(login).toHaveBeenCalledWith('alice@example.com', 'correct-horse');
  });

  it('disables the button while the request is running', async () => {
    let finish!: () => void;
    login.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillAndSubmit(user);

    expect(screen.getByRole('button', { name: 'Log in' })).toBeDisabled();
    await act(async () => finish());
  });

  it("shows the API's message when the login is rejected, and lets the user try again", async () => {
    login.mockRejectedValue(new ApiError(401, 'Invalid email or password'));
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
    expect(screen.getByRole('button', { name: 'Log in' })).toBeEnabled();
  });

  it('shows validation messages under the matching field', async () => {
    login.mockRejectedValue(
      new ApiError(400, 'Validation failed', [{ path: 'email', message: 'Enter a valid email' }]),
    );
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillAndSubmit(user);

    expect(await screen.findByText('Enter a valid email')).toBeInTheDocument();
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(); // no general banner for field errors
  });

  it('shows a friendly message for unexpected errors', async () => {
    login.mockRejectedValue(new Error('kaboom'));
    const user = userEvent.setup();
    render(<LoginForm />);

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Please try again.',
    );
  });
});
