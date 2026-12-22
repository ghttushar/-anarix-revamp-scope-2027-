import { useEffect, useMemo, useState } from 'react';
import type { AlertItem } from '@legacy/constants/signals/prototype-data';
import ImgComponent from '@legacy/app/components/common/img-component/img-component';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TablePagination } from '@/components/tables/TablePagination';
import { TableEmpty } from '@/components/kit/EmptyState';
import { Checkbox } from '@/components/ui/checkbox';
import { deriveSku } from './items-util';
import { CloseIcon } from './icons';
import motion from './motion.module.scss';
import { SearchField, FilterButton, FilterFacet, FilterThreshold, ExportButton } from '@/components/bars';
import { exportCsv } from '@/lib/exportCsv';
import { Button } from '@/components/ui/button';

interface Props {
  items: AlertItem[];
  itemCount: number;
  breakdown: string;
  onClose: () => void;
  /** 'select' (Alerts' Execute): every item starts ticked, and the footer runs the action on the ticked ones. */
  mode?: 'view' | 'select';
  /** The action being executed, for the select-mode title and button. */
  actionLabel?: string;
  onConfirm?: (keys: string[]) => void;
  /** Adds a Status column: the action applied to an item, or Pending. */
  statusFor?: (item: AlertItem) => string;
  title?: string;
}

function exportItemsCsv(items: AlertItem[]) {
  exportCsv(
    'affected-items.csv',
    ['Product Name', 'SKU', 'ASIN Number', 'Impact'],
    items.map((it) => [it.name, deriveSku(it.name, it.sku), it.sku, it.impact]),
    items.length === 1 ? 'item' : 'items',
  );
}

const plural = (n: number, one: string) => `${n} ${n === 1 ? one : `${one}s`}`;

export function ItemsModal({ items, itemCount, breakdown, onClose, mode = 'view', actionLabel, onConfirm, statusFor, title }: Props) {
  const selecting = mode === 'select';
  const [rowSelection, setRowSelection] = useState<Record<string, boolean>>(() => (selecting ? Object.fromEntries(items.map((it) => [it.sku, true])) : {}));
  const picked = Object.keys(rowSelection).filter((k) => rowSelection[k]);
  const stillAffected = statusFor ? items.filter((it) => statusFor(it) === 'Pending').length : null;
  const [search, setSearch] = useState('');
  const [op, setOp] = useState<'>' | '<'>('>');
  const [threshold, setThreshold] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const filtered = useMemo(() => {
    return items.filter((it) => {
      if (search && !(it.name + it.sku).toLowerCase().includes(search.toLowerCase())) return false;
      if (threshold) {
        const t = parseFloat(threshold.replace(/[^0-9.]/g, '')) || 0;
        const v = Math.abs(parseFloat(it.impact.replace(/[^0-9.]/g, '')) || 0);
        if (op === '>' && !(v > t)) return false;
        if (op === '<' && !(v < t)) return false;
      }
      return true;
    });
  }, [items, search, op, threshold]);

  const shown = filtered.slice((page - 1) * pageSize, page * pageSize);
  const cols = 5 + (selecting ? 1 : 0) + (statusFor ? 1 : 0);

  useEffect(() => {
    setPage(1);
  }, [search, op, threshold]);

  return (
    <div className={motion.backdropIn} style={{ position: 'fixed', inset: 0, background: 'rgba(20, 22, 33, .44)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 200 }}>
      <div className={motion.overlayIn} style={{ width: 1180, maxHeight: 'calc(84vh / var(--ui-scale, 1))', background: 'hsl(var(--card))', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
          <span style={{ font: '700 15px/1 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>{title ?? (selecting ? `Choose items · ${actionLabel ?? 'Execute'}` : 'All affected items')}</span>
          <span style={{ font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{breakdown}</span>
          <SearchField className="ml-auto w-60" value={search} onChange={setSearch} placeholder="Search ASIN, listing or campaign" />
          <FilterButton named align="end" contentClassName="z-[210]" count={threshold ? 1 : 0} onClearAll={() => setThreshold('')}>
            <FilterFacet label="Impact">
              <FilterThreshold ops={['>', '<'] as const} op={op} onOpChange={setOp} value={threshold} onValueChange={setThreshold} placeholder="impact" ariaLabel="Impact threshold" />
            </FilterFacet>
          </FilterButton>
          <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer', padding: '0 4px' }}><CloseIcon size={13} /></span>
        </div>
        <div style={{ padding: '8px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 'none' }}>
          <span style={{ font: '400 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>
            {selecting ? `Untick the items to leave out. Showing ${filtered.length} of ${itemCount}` : `Showing ${filtered.length} of ${itemCount}`}
            {stillAffected !== null && stillAffected < items.length && (stillAffected === 0
              ? <> · <b style={{ color: 'hsl(var(--success))', fontWeight: 600 }}>all handled</b></>
              : <> · <b style={{ color: 'hsl(var(--warning))', fontWeight: 600 }}>{stillAffected} still affected</b></>)}
          </span>
          <ExportButton
            contentClassName="z-[210]"
            filterCount={(search ? 1 : 0) + (threshold ? 1 : 0)}
            onExport={(scope) => exportItemsCsv(scope === 'all' ? items : filtered)}
          />
        </div>
        <div style={{ flex: 1, minHeight: 0, padding: '0 22px 20px' }}>
          {/* The secondary table: a quiet list of items inside the modal. */}
          <div data-table-frame className="rounded-lg border border-border bg-card">
            <div style={{ maxHeight: selecting ? 400 : 440, overflow: 'auto' }}>
              <Table variant="secondary">
                <TableHeader>
                  <TableRow>
                    {selecting && (
                      <TableHead className="w-10">
                        <Checkbox
                          aria-label="Select all shown"
                          checked={shown.length > 0 && shown.every((it) => rowSelection[it.sku]) ? true : shown.some((it) => rowSelection[it.sku]) ? 'indeterminate' : false}
                          onCheckedChange={(v) => setRowSelection((r) => ({ ...r, ...Object.fromEntries(filtered.map((it) => [it.sku, !!v])) }))}
                        />
                      </TableHead>
                    )}
                    <TableHead className="w-12">Image</TableHead>
                    <TableHead>Product name</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>ASIN number</TableHead>
                    <TableHead className="text-right">Impact</TableHead>
                    {statusFor && <TableHead>Status</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody empty={<TableEmpty colSpan={cols} kind="no-results" query={search} action={{ label: 'Clear search', onClick: () => { setSearch(''); setThreshold(''); } }} />}>
                  {shown.map((it) => {
                    const label = statusFor?.(it);
                    return (
                      <TableRow key={it.sku} data-state={selecting && rowSelection[it.sku] ? 'selected' : undefined}>
                        {selecting && (
                          <TableCell>
                            <Checkbox aria-label={`Select ${it.name}`} checked={!!rowSelection[it.sku]} onCheckedChange={(v) => setRowSelection((r) => ({ ...r, [it.sku]: !!v }))} />
                          </TableCell>
                        )}
                        <TableCell>
                          <ImgComponent imageURL="" alt="Product" isProduct customStyles={{ width: 22, height: 22, objectFit: 'contain', borderRadius: 5 }} />
                        </TableCell>
                        <TableCell>
                          <span className="block max-w-[340px] truncate text-foreground" title={it.name}>{it.name}</span>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{deriveSku(it.name, it.sku)}</TableCell>
                        <TableCell className="text-muted-foreground">{it.sku}</TableCell>
                        <TableCell className="text-right font-medium text-foreground">{it.impact}</TableCell>
                        {statusFor && (
                          <TableCell className={label === 'Pending' ? 'text-warning' : label === 'Dismissed' ? 'text-faint' : 'text-success'}>{label}</TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            <TablePagination page={page} pageSize={pageSize} totalItems={filtered.length} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </div>
        </div>
        {selecting && (
          <div style={{ padding: '12px 22px', borderTop: '1px solid hsl(var(--border))', background: 'hsl(var(--muted) / 0.5)', display: 'flex', alignItems: 'center', gap: 10, flex: 'none' }}>
            <span style={{ font: '600 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>{picked.length} of {itemCount} selected</span>
            {picked.length < itemCount && picked.length > 0 && (
              <span style={{ font: '400 11.5px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>The other {itemCount - picked.length} stay open for a different action.</span>
            )}
            <Button variant="text" size="sm" onClick={onClose} className="ml-auto">Cancel</Button>
            <span
              role="button" aria-disabled={picked.length === 0}
              onClick={() => { if (picked.length > 0) onConfirm?.(picked); }}
              className={picked.length > 0 ? motion.btnPrimary : undefined}
              style={{ padding: '10px 16px', borderRadius: 7, background: picked.length > 0 ? 'hsl(var(--primary))' : 'hsl(var(--primary) / 0.14)', color: picked.length > 0 ? 'hsl(var(--card))' : 'hsl(var(--text-faint))', font: '600 12px/1 Noto Sans,sans-serif', cursor: picked.length > 0 ? 'pointer' : 'not-allowed' }}
            >
              Execute on {plural(picked.length, 'item')}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
