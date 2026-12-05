import { useMemo, useState } from 'react';
import type { AuditEntry } from '../../hooks/useAdminData';
import type { NotificationLog } from '../../types/bedspace';
import { Badge, Panel, formatDateTime, inputClass } from './ui';

export function ActivityTab({
  audit,
  notifications,
}: {
  audit: AuditEntry[];
  notifications: NotificationLog[];
}) {
  const [channel, setChannel] = useState('all');
  const filtered = useMemo(
    () => (channel === 'all' ? notifications : notifications.filter((n) => n.channel === channel)),
    [channel, notifications]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
      <Panel title="Admin audit trail" subtitle="Who approved, rejected or suspended which account">
        {audit.length === 0 ? (
          <p className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
            No admin actions recorded yet.
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant max-h-[520px] overflow-y-auto">
            {audit.map((a) => (
              <li key={a.id} className="p-4 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="primary">{a.action}</Badge>
                  <span className="font-body text-[14px] font-medium text-light-on-surface">{a.target}</span>
                </div>
                {a.detail && (
                  <p className="font-body text-[13px] text-light-on-surface-variant">Reason: {a.detail}</p>
                )}
                <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                  by {a.actor} · {formatDateTime(a.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="SMS & Email Log"
        subtitle="Alerts sent to your account"
        actions={
          <select
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
            aria-label="Filter notification channel"
            className={inputClass}
          >
            <option value="all">All</option>
            <option value="SMS">SMS</option>
            <option value="Email">Email</option>
          </select>
        }
      >
        <ul className="divide-y divide-light-outline-variant max-h-[520px] overflow-y-auto">
          {filtered.length === 0 ? (
            <li className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
              No {channel === 'all' ? '' : channel} dispatches recorded yet.
            </li>
          ) : (
            filtered.map((item) => (
              <li key={item.id} className="p-4 flex items-start gap-2.5">
                <span className="px-2 py-0.5 rounded bg-ice-tint text-deep-cobalt font-mono text-[12px] font-medium shrink-0">
                  {item.channel}
                </span>
                <div className="min-w-0">
                  <p className="font-body text-[14px] leading-[20px] text-light-on-surface">{item.text}</p>
                  <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">{item.time}</span>
                </div>
              </li>
            ))
          )}
        </ul>
      </Panel>
    </div>
  );
}
