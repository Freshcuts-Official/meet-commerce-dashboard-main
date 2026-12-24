import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const choosePassword = vi.hoisted(() => vi.fn());
vi.mock('../../services/authSession', () => ({ MIN_PASSWORD_LENGTH: 12, choosePassword, chooseStore: vi.fn() }));

import { ChoosePasswordStep } from '../../components/auth/SignInSteps';

const step = { ok: false, kind: 'choose-password', currentPassword: 'given-password', pending: { token: 't', user: {}, shops: [] } } as any;
const type = (value: string, again = value) => {
  fireEvent.change(screen.getByLabelText('New password'), { target: { value } });
  fireEvent.change(screen.getByLabelText('New password again'), { target: { value: again } });
};
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save and continue' }));

describe('choosing your first password', () => {
  beforeEach(() => { choosePassword.mockReset().mockResolvedValue({ ok: true }); });
  afterEach(cleanup);

  it('says how many characters were typed when it is one short', () => {
    render(<ChoosePasswordStep step={step} onResult={vi.fn()} />);
    type('abcde@12345');
    screen.getByText('11 of 12 characters');
    save();
    expect(screen.getByRole('alert').textContent).toContain('You typed 11 characters');
    expect(choosePassword).not.toHaveBeenCalled();
  });

  it('accepts exactly 12 characters with a symbol', async () => {
    const onResult = vi.fn();
    render(<ChoosePasswordStep step={step} onResult={onResult} />);
    type('abcdef@12345');
    screen.getByText('Long enough');
    save();
    await waitFor(() => expect(onResult).toHaveBeenCalledWith({ ok: true }));
  });

  it('shows the typed password on request', () => {
    render(<ChoosePasswordStep step={step} onResult={vi.fn()} />);
    fireEvent.click(screen.getByLabelText('Show password'));
    expect((screen.getByLabelText('New password') as HTMLInputElement).type).toBe('text');
  });
});
