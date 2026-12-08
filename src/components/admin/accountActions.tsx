import { useCallback, useState } from 'react';
import type { ActionResult, AccountAction, AdminUser, ResetLink } from '../../hooks/useAdminData';
import { ConfirmDialog } from './ui';
import { ResetLinkDialog } from './ResetLinkDialog';

const COPY: Record<AccountAction, { title: string; confirm: string; danger: boolean; reason: boolean; ask: boolean }> = {
  verify: { title: 'Verify landlord', confirm: 'Verify', danger: false, reason: false, ask: false },
  reject: { title: 'Reject application', confirm: 'Reject', danger: true, reason: true, ask: true },
  suspend: { title: 'Suspend account', confirm: 'Suspend', danger: true, reason: true, ask: true },
  reactivate: { title: 'Reactivate account', confirm: 'Reactivate', danger: false, reason: false, ask: false },
  confirm_email: { title: 'Confirm email', confirm: 'Confirm', danger: false, reason: false, ask: false },
  send_reset: { title: 'Create password reset link', confirm: 'Create link', danger: false, reason: false, ask: true },
};

function displayName(u: AdminUser): string {
  return u.role === 'landlord' && u.propertyName ? u.propertyName : u.fullName;
}

function dialogMessage(user: AdminUser, action: AccountAction): string {
  const name = displayName(user);
  switch (action) {
    case 'reject':
      return `${name} will not be able to sign in or publish listings. They are notified by email.`;
    case 'suspend':
      return `${name} will be signed out of new sessions and ${
        user.role === 'landlord' ? 'their listings are hidden from tenants' : 'cannot reserve bedspaces'
      } until reactivated.`;
    case 'reactivate':
      return `${name} will be able to sign in again.`;
    case 'send_reset':
      return `A one-time reset link is created for ${user.email}. You then send it from your own Gmail. The old password keeps working until they use the link.`;
    default:
      return `${name} will be able to sign in and publish listings.`;
  }
}

/** Runs verify / reject / suspend / reactivate, asking for confirmation where it matters. */
export function useAccountActions(
  act: (userId: string, action: AccountAction, reason?: string) => Promise<ActionResult>,
  showToast: (message: string, tone?: 'info' | 'success') => void
) {
  const [pending, setPending] = useState<{ user: AdminUser; action: AccountAction } | null>(null);
  const [resetLink, setResetLink] = useState<ResetLink | null>(null);

  const run = useCallback(
    async (user: AdminUser, action: AccountAction, reason = '') => {
      const result = await act(user.id, action, reason);
      if (!result.ok) {
        showToast(result.error);
        return;
      }
      if (action === 'send_reset' && result.resetLink) {
        setResetLink(result.resetLink);
        return;
      }
      const name = displayName(user);
      const done: Record<AccountAction, string> = {
        verify: `${name} verified. Approval email dispatched.`,
        reject: `${name}'s application was rejected.`,
        suspend: `${name} suspended.`,
        reactivate: `${name} reactivated.`,
        confirm_email: `${name}'s email confirmed. They can sign in now.`,
        send_reset: `Reset link created for ${user.email}.`,
      };
      showToast(done[action], 'success');
    },
    [act, showToast]
  );

  const request = useCallback(
    (user: AdminUser, action: AccountAction) => {
      if (COPY[action].ask) setPending({ user, action });
      else void run(user, action);
    },
    [run]
  );

  const copy = pending ? COPY[pending.action] : COPY.verify;
  const dialog = (
    <>
    <ConfirmDialog
      open={pending !== null}
      title={copy.title}
      message={pending ? dialogMessage(pending.user, pending.action) : ''}
      confirmLabel={copy.confirm}
      danger={copy.danger}
      askReason={copy.reason}
      onClose={() => setPending(null)}
      onConfirm={async (reason) => {
        if (!pending) return;
        await run(pending.user, pending.action, reason);
        setPending(null);
      }}
    />
    {resetLink && <ResetLinkDialog data={resetLink} onClose={() => setResetLink(null)} />}
    </>
  );

  return { request, dialog };
}

export { displayName };
