import { useMemo, useState } from 'react';
import { useBedspace } from '../context/BedspaceContext';

export function AdminVerifyView() {
  const { applicants, notifications, verifyApplicant } = useBedspace();
  const [channelFilter, setChannelFilter] = useState('all');

  const pendingCount = useMemo(
    () => applicants.filter((a) => a.status === 'Pending').length,
    [applicants]
  );

  const verifiedCount = useMemo(
    () => applicants.filter((a) => a.status === 'Verified').length,
    [applicants]
  );

  const filteredNotifs = useMemo(() => {
    if (channelFilter === 'all') return notifications;
    return notifications.filter((n) => n.channel === channelFilter);
  }, [channelFilter, notifications]);

  return (
    <div className="p-6 pb-24 max-w-[1280px] w-full mx-auto flex flex-col gap-6">
      {/* System Metrics */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Pending Verifications
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-light-warning">
            {pendingCount}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Landlord permits awaiting review
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            Verified Properties
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-deep-cobalt">
            {verifiedCount}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Verified landlord applications
          </span>
        </article>

        <article className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant p-4 flex flex-col gap-1">
          <span className="font-label text-[12px] font-semibold text-light-on-surface-variant">
            SMS &amp; Email Alerts
          </span>
          <span className="font-headline text-[24px] leading-[30px] font-semibold tabular-nums text-light-success">
            {notifications.length}
          </span>
          <span className="font-body text-[12px] text-light-on-surface-variant">
            Dispatches recorded in the log
          </span>
        </article>
      </section>

      {/* Two-Column Operations Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-start">
        {/* Landlord Verification Queue */}
        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low">
            <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
              Landlord Verification Queue
            </h2>
            <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
              Verify business permits and government IDs before listings go live.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                  >
                    Applicant / Property
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                  >
                    Documents
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-4 py-3 font-label text-[12px] font-semibold text-light-on-surface-variant text-right"
                  >
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {applicants.length === 0 && (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-4 py-8 text-center font-body text-[14px] text-light-on-surface-variant"
                    >
                      No landlord applications yet.
                    </td>
                  </tr>
                )}
                {applicants.map((app) => {
                  const badgeClass =
                    app.status === 'Verified'
                      ? 'bg-light-success-container text-light-on-success-container'
                      : 'bg-light-warning-container text-light-on-warning-container';

                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-light-surface-container-low transition-colors duration-150"
                    >
                      <td className="px-4 py-3">
                        <span className="block font-body text-[14px] font-medium text-light-on-surface">
                          {app.name}
                        </span>
                        <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                          {app.owner} · {app.id}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-body text-[14px] text-light-on-surface-variant">
                        {app.docs}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-[11px] font-semibold ${badgeClass}`}
                        >
                          {app.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {app.status === 'Pending' ? (
                          <button
                            type="button"
                            onClick={() => verifyApplicant(app.id)}
                            className="px-3 py-1 rounded bg-light-primary text-light-on-primary hover:bg-deep-cobalt font-label text-[11px] font-semibold cursor-pointer"
                          >
                            Verify
                          </button>
                        ) : (
                          <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                            Approved
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Transaction Notification Log */}
        <section className="rounded-md bg-light-surface-container-lowest border border-light-outline-variant overflow-hidden">
          <div className="p-4 border-b border-light-outline-variant bg-light-surface-container-low flex items-center justify-between gap-2">
            <div>
              <h2 className="font-headline text-[20px] leading-[26px] font-semibold text-light-on-surface">
                SMS &amp; Email Log
              </h2>
              <p className="font-body text-[14px] leading-[20px] text-light-on-surface-variant">
                Live transaction dispatches
              </p>
            </div>
            <select
              value={channelFilter}
              onChange={(e) => setChannelFilter(e.target.value)}
              aria-label="Filter notification channel"
              className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1 text-[12px] font-semibold focus:border-royal-blue focus:ring-2 focus:ring-soft-azure focus:outline-none"
            >
              <option value="all">All</option>
              <option value="SMS">SMS</option>
              <option value="Email">Email</option>
            </select>
          </div>

          <ul className="divide-y divide-light-outline-variant max-h-[420px] overflow-y-auto">
            {filteredNotifs.length === 0 ? (
              <li className="p-6 text-center font-body text-[14px] text-light-on-surface-variant">
                No {channelFilter} dispatches recorded yet.
              </li>
            ) : (
              filteredNotifs.map((item) => (
                <li key={item.id} className="p-4 flex items-start gap-2.5">
                  <span className="px-2 py-0.5 rounded bg-ice-tint text-deep-cobalt font-mono text-[12px] font-medium shrink-0">
                    {item.channel}
                  </span>
                  <div className="min-w-0">
                    <p className="font-body text-[14px] leading-[20px] text-light-on-surface">
                      {item.text}
                    </p>
                    <span className="font-label text-[11px] font-semibold text-light-on-surface-variant">
                      {item.time}
                    </span>
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>
      </div>
    </div>
  );
}
