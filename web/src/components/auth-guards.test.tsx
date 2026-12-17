import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuestOnly, RequireAuth } from './auth-guards';

// A controllable fake of the login state and of the router.
const mocks = vi.hoisted(() => ({
  status: 'loading' as 'loading' | 'anonymous' | 'authenticated',
  router: { replace: vi.fn() },
}));
vi.mock('@/components/auth-provider', () => ({ useAuth: () => ({ status: mocks.status }) }));
vi.mock('next/navigation', () => ({ useRouter: () => mocks.router }));

beforeEach(() => {
  mocks.router.replace.mockReset();
});

describe('RequireAuth (protects the dashboard)', () => {
  it('shows a spinner, not the page, while the session is being checked', () => {
    mocks.status = 'loading';
    render(<RequireAuth>secret page</RequireAuth>);

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });

  it('sends anonymous visitors to /login and never shows the page', () => {
    mocks.status = 'anonymous';
    render(<RequireAuth>secret page</RequireAuth>);

    expect(mocks.router.replace).toHaveBeenCalledWith('/login');
    expect(screen.queryByText('secret page')).not.toBeInTheDocument();
  });

  it('shows the page to logged-in users', () => {
    mocks.status = 'authenticated';
    render(<RequireAuth>secret page</RequireAuth>);

    expect(screen.getByText('secret page')).toBeInTheDocument();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });
});

describe('GuestOnly (login and register pages)', () => {
  it('shows the page to anonymous visitors', () => {
    mocks.status = 'anonymous';
    render(<GuestOnly>login form</GuestOnly>);

    expect(screen.getByText('login form')).toBeInTheDocument();
    expect(mocks.router.replace).not.toHaveBeenCalled();
  });

  it('sends logged-in users to the dashboard', () => {
    mocks.status = 'authenticated';
    render(<GuestOnly>login form</GuestOnly>);

    expect(mocks.router.replace).toHaveBeenCalledWith('/dashboard');
    expect(screen.queryByText('login form')).not.toBeInTheDocument();
  });

  it('shows a spinner while the session is being checked', () => {
    mocks.status = 'loading';
    render(<GuestOnly>login form</GuestOnly>);

    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
});
