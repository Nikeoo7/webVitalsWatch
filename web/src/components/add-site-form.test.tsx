import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '@/lib/api';
import { AddSiteForm } from './add-site-form';

// Keep the real ApiError, but replace the network calls.
const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  api: { post },
}));

async function addSite(user: ReturnType<typeof userEvent.setup>, name: string, url: string) {
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Page URL'), url);
  await user.click(screen.getByRole('button', { name: 'Add site' }));
}

describe('AddSiteForm', () => {
  beforeEach(() => {
    post.mockReset();
  });

  it('adds https:// when the user types only a domain', async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={vi.fn().mockResolvedValue(undefined)} />);

    await addSite(user, 'My shop', 'example.com');

    expect(post).toHaveBeenCalledWith('/api/sites', {
      name: 'My shop',
      url: 'https://example.com',
      strategy: 'mobile', // the default choice
    });
  });

  it('keeps a scheme the user typed', async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={vi.fn().mockResolvedValue(undefined)} />);

    await addSite(user, 'Old site', 'http://example.com/page');

    expect(post).toHaveBeenCalledWith(
      '/api/sites',
      expect.objectContaining({ url: 'http://example.com/page' }),
    );
  });

  it("sends 'desktop' when that option is chosen", async () => {
    post.mockResolvedValue({});
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={vi.fn().mockResolvedValue(undefined)} />);

    await user.click(screen.getByLabelText('Desktop'));
    await addSite(user, 'Shop', 'example.com');

    expect(post).toHaveBeenCalledWith(
      '/api/sites',
      expect.objectContaining({ strategy: 'desktop' }),
    );
  });

  it('tells the parent and clears the form after a successful add', async () => {
    post.mockResolvedValue({});
    const onAdded = vi.fn().mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={onAdded} />);

    await addSite(user, 'Shop', 'example.com');

    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText('Name')).toHaveValue('');
    expect(screen.getByLabelText('Page URL')).toHaveValue('');
  });

  it("shows the server's error and does not tell the parent", async () => {
    post.mockRejectedValue(new ApiError(409, 'You are already monitoring this URL'));
    const onAdded = vi.fn();
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={onAdded} />);

    await addSite(user, 'Shop', 'example.com');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You are already monitoring this URL',
    );
    expect(onAdded).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Add site' })).toBeEnabled();
  });

  it('shows a validation message under the URL field', async () => {
    post.mockRejectedValue(
      new ApiError(400, 'Validation failed', [
        { path: 'url', message: 'Private or local addresses are not allowed' },
      ]),
    );
    const user = userEvent.setup();
    render(<AddSiteForm onAdded={vi.fn()} />);

    await addSite(user, 'Local', 'localhost:3000');

    expect(
      await screen.findByText('Private or local addresses are not allowed'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Page URL')).toHaveAttribute('aria-invalid', 'true');
  });

  it('shows Cancel only when the parent can handle it', async () => {
    const onCancel = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<AddSiteForm onAdded={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();

    rerender(<AddSiteForm onAdded={vi.fn()} onCancel={onCancel} />);
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
