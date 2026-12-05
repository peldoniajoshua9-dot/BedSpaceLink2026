import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import type { AdminProperty } from '../../hooks/useAdminData';
import { Badge, DataTable, Panel, Th, inputClass, peso } from './ui';

export function PropertiesTab({ properties }: { properties: AdminProperty[] }) {
  const [query, setQuery] = useState('');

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

  return (
    <Panel
      title="Properties"
      subtitle="Every room listed on the platform and how full it is"
      actions={
        <div className="relative">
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
            className={`${inputClass} pl-8 w-64`}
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
          </>
        }
      >
        {rows.map((p) => {
          const total = p.available + p.reserved + p.occupied;
          const pct = total === 0 ? 0 : Math.round(((p.reserved + p.occupied) / total) * 100);
          const live = p.landlordStatus === 'active';
          return (
            <tr key={p.id} className="hover:bg-light-surface-container-low transition-colors duration-150">
              <td className="px-4 py-3">
                <span className="block font-body text-[14px] font-medium text-light-on-surface">{p.name}</span>
                <span className="block font-label text-[11px] font-semibold text-light-on-surface-variant">
                  {p.location}
                </span>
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
                <Badge tone={live ? 'success' : 'warning'}>{live ? 'Live' : 'Hidden'}</Badge>
              </td>
            </tr>
          );
        })}
      </DataTable>
    </Panel>
  );
}
