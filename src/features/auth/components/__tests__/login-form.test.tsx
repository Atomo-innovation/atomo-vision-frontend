import { describe, expect, it, vi } from 'vitest';

import { LoginForm } from '@/features/auth/components/login-form';
import { renderApp, screen } from '@/testing/test-utils';

describe('LoginForm Component', () => {
  it('renders login form inputs, submit button, and setup wizard navigation links', async () => {
    const onSuccess = vi.fn();
    await renderApp(
      <LoginForm onSuccess={onSuccess} defaultEmail="test@example.com" />,
      {
        path: '/setup/login',
        url: '/setup/login',
      },
    );

    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /log in/i })).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /start setup wizard/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /create account/i }),
    ).toBeInTheDocument();
  });
});
