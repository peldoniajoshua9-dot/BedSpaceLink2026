import { useMemo, useState } from 'react';
import { BedDouble, Search } from 'lucide-react';
import type { ActionResult, AdminProperty } from '../../hooks/useAdminData';
import { ActionButton, Badge, ConfirmDialog, DataTable, Panel, Th, inputClass, peso } from './ui';

type Pending = { property: AdminProperty; kind: 'hide' | 'photo' } | null;

function Thumb({ property }: { property: AdminProperty }) {
  const [failed, setFailed] = useState(false);
  if (!property.image || failed) {
    return (
      <div className="w-14 h-14 rounded bg-ice-tint flex items-center justify-center shrink-0" aria-label="No photo">
        <BedDouble className="w-6 h-6 text-deep-cobalt/70" aria-hidden="true" />
      </div>
    );
  }
  return (
    <img
      src={property.image}
      alt={property.name}
      onError={() => setFailed(true)}
      className="w-14 h-14 rounded object-cover shrink-0"
    />
  );
}

export function PropertiesTab({
  properties,
  onSetHidden,
  onClearPhoto,
  showToast,
}: {
  properties: AdminProperty[];
  onSetHidden: (roomId: string, hidden: boolean, reason?: string) => Promise<ActionResult>;
  onClearPhoto: (roomId: string, reason?: string) => Promise<ActionResult>;
  showToast: (message: string, tone?: 'info' | 'success') => void;
}) {
  const [query, setQuery] = useState('');
  const [pending, setPending] = useState<Pending>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return properties;
    return properties.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.landlordName.toLowerCase().includes(q)
    );
  }, [properties, query]);

  const run = async (result: Promise<ActionResult>, doneMessage: string) => {
    const r = await result;
    showToast(r.ok ? doneMessage : r.error, r.ok ? 'success' : 'info');
  };

  const showAgain = (p: AdminProperty) => run(onSetHidden(p.id, false), `${p.name} is visible to tenants again.`);

  return (
    <Panel
      title="Properties"
      subtitle="Every listed room. Hide a listing from tenants or remove photos that break the rules."
      actions={
        <div className="relative w-full sm:w-auto">
          <Search
            className="w-4 h-4 absolute left-2.5 top-1/2 -translate-y-1/2 text-light-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search room, location, landlord…"
            aria-label="Search properties"
            className={`${inputClass} pl-8 w-full sm:w-64`}
          />
        </div>
      }
    >
      <DataTable
        isEmpty={rows.length === 0}
        empty={properties.length === 0 ? 'No rooms have been listed yet.' : 'No properties match your search.'}
        head={
          <>
            <Th>Room</Th>
            <Th>Landlord</Th>
            <Th>Rate / month</Th>
            <Th>Beds (free · reserved · occupied)</Th>
            <Th>Occupancy</Th>
            <Th>Visibility</Th>
            <Th right>Actions</Th>
          </>
        }
      >
        {rows.map((p) => {
          const total = p.available + p.reserved + p.occupied;
          const pct = total === 0 ? 0 : Math.round(((p.reserved + p.occupied) / total) * 100);
          const landlordLive = p.landlordStatus === 'active';
          return (
            <tr key={p.id} className="hover:bg-light-surface-container-low transition-colors duration-150">
              <td className="px-4 py-3">
                <div className="flex items-center gap-3">
                  <Thumb property={p} />
                  <div className="min-w-0">
                    <span className="block font-body text-[14px] font-medium text-light-on-surface">{p.name}</span>
                    <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                      {p.location}
                    </span>
                  </div>
                </div>
              </td>
              <td className="px-4 py-3 font-body text-[14px] text-light-on-surface-variant">{p.landlordName}</td>
              <td className="px-4 py-3 font-body text-[14px] tabular-nums text-light-on-surface whitespace-nowrap">
                {peso(p.rate)}
              </td>
              <td className="px-4 py-3 font-body text-[14px] tabular-nums text-light-on-surface-variant whitespace-nowrap">
                {p.available} · {p.reserved} · {p.occupied}
                <span className="text-light-outline"> / {total}</span>
              </td>
              <td className="px-4 py-3 min-w-[130px]">
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-light-surface-container-high overflow-hidden">
                    <div className="h-full bg-deep-cobalt" style={{ width: `${pct}%` }} />
                  </div>
                  <span className="font-label text-[11px] font-semibold tabular-nums text-light-on-surface-variant w-9 text-right">
                    {pct}%
                  </span>
                </div>
              </td>
              <td className="px-4 py-3">
                {p.hidden ? (
                  <Badge tone="warning">Hidden by admin</Badge>
                ) : landlordLive ? (
                  <Badge tone="success">Live</Badge>
                ) : (
                  <Badge tone="warning">Landlord inactive</Badge>
                )}
              </td>
              <td className="px-4 py-3 text-right whitespace-nowrap">
                <div className="inline-flex gap-2">
                  {p.hidden ? (
                    <ActionButton variant="outline" onClick={() => void showAgain(p)}>
                      Show to tenants
                    </ActionButton>
                  ) : (
                    <ActionButton variant="danger" onClick={() => setPending({ property: p, kind: 'hide' })}>
                      Hide
                    </ActionButton>
                  )}
                  {p.photoCount > 0 && (
                    <ActionButton variant="outline" onClick={() => setPending({ property: p, kind: 'photo' })}>
                      {p.photoCount > 1 ? `Remove ${p.photoCount} photos` : 'Remove photo'}
                    </ActionButton>
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </DataTable>

      <ConfirmDialog
        open={pending !== null}
        title={pending?.kind === 'photo' ? 'Remove room photos' : 'Hide listing from tenants'}
        message={
          pending?.kind === 'photo'
            ? `All photos of ${pending.property.name} will be deleted and the landlord is asked to upload new ones.`
            : pending
              ? `${pending.property.name} will disappear from the tenant Bedspace Finder. Existing reservations are not affected. The landlord is notified by email.`
              : ''
        }
        confirmLabel={pending?.kind === 'photo' ? 'Remove photos' : 'Hide listing'}
        danger
        askReason
        onClose={() => setPending(null)}
        onConfirm={async (reason) => {
          if (!pending) return;
          const { property, kind } = pending;
          if (kind === 'photo') {
            await run(onClearPhoto(property.id, reason), `Photos of ${property.name} removed.`);
          } else {
            await run(onSetHidden(property.id, true, reason), `${property.name} hidden from tenants.`);
          }
          setPending(null);
        }}
      />
    </Panel>
  );
}
