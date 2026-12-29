import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { CallInfo } from '../machine';
import { callStore } from '../store';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), usePathname: () => '/interpreter' }));
vi.mock('@/features/call/actions', () => ({ recordCall: vi.fn(async () => ({ ok: true })) }));

const { default: CallOverlays } = await import('./overlays');

const call: CallInfo = { id: 'R-7', caller: 'Omar Haddad', account: 'Riverbend Urgent Care', language: 'Spanish', modality: 'audio', emergency: true };

function ring() {
  act(() => {
    callStore.dispatch({ type: 'RESET' });
    callStore.dispatch({ type: 'CHECK_DEVICES' });
    callStore.dispatch({ type: 'GO_ONLINE' });
    callStore.dispatch({ type: 'INCOMING', call, at: Date.now() });
  });
}

describe('incoming call dialog', () => {
  beforeEach(() => {
    push.mockClear();
    render(<CallOverlays name="Inés Morel" />);
    ring();
  });

  it('is a modal dialog that says who is calling, how, and that it is urgent', () => {
    const dialog = screen.getByRole('dialog', { name: 'Incoming call' });
    expect(dialog).toHaveTextContent('Omar Haddad');
    expect(dialog).toHaveTextContent('Riverbend Urgent Care');
    expect(dialog).toHaveTextContent('Emergency');
    expect(dialog).toHaveTextContent('Audio');
    expect(dialog).toHaveTextContent('Spanish ↔ English');
    expect(dialog).toHaveProperty('open', true);
  });

  it('puts focus on Accept and has no close button', () => {
    expect(screen.getByRole('button', { name: 'Accept' })).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });

  it('accepts: the machine connects and the room opens', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));
    expect(callStore.getState().phase).toBe('connecting');
    expect(push).toHaveBeenCalledWith('/interpreter/call');
  });

  it('declines: back online, dialog gone', async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Decline' }));
    expect(callStore.getState().phase).toBe('online');
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
