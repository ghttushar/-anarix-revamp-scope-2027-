import { useEffect, useMemo, useState } from 'react';
import type { AlertItem } from '@legacy/constants/signals/prototype-data';
import ImgComponent from '@legacy/app/components/common/img-component/img-component';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TablePagination } from '@/components/tables/TablePagination';
import { TableEmpty } from '@/components/kit/EmptyState';
import { Checkbox } from '@/components/ui/checkbox';
import { deriveSku } from './items-util';
import { CloseIcon, DownloadIcon } from './icons';
import motion from './motion.module.scss';
import { SearchField } from '@/components/bars';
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

function downloadItemsCsv(items: AlertItem[]) {
  const header = ['Product Name', 'SKU', 'ASIN Number', 'Impact'];
  const rows = items.map((it) => [it.name, deriveSku(it.name, it.sku), it.sku, it.impact]);
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    .join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'affected-items.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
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
      <div className={motion.overlayIn} style={{ width: 1180, maxHeight: '84vh', background: 'hsl(var(--card))', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '16px 22px', borderBottom: '1px solid hsl(var(--border))', display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}>
          <span style={{ font: '700 15px/1 Noto Sans,sans-serif', color: 'hsl(var(--foreground))' }}>{title ?? (selecting ? `Choose items · ${actionLabel ?? 'Execute'}` : 'All affected items')}</span>
          <span style={{ font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--muted-foreground))' }}>{breakdown}</span>
          <SearchField className="ml-auto w-60" value={search} onChange={setSearch} placeholder="Search ASIN, listing or campaign" />
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, border: '1px solid hsl(var(--border))', borderRadius: 7, overflow: 'hidden' }}>
            <span onClick={() => setOp('>')} className={motion.pressable} style={{ padding: '9px 10px', background: op === '>' ? 'hsl(var(--tint))' : 'hsl(var(--card))', font: '700 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', cursor: 'pointer', transition: 'background 120ms ease-out' }}>{'>'}</span>
            <span onClick={() => setOp('<')} className={motion.pressable} style={{ padding: '9px 10px', background: op === '<' ? 'hsl(var(--tint))' : 'hsl(var(--card))', font: '700 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', cursor: 'pointer', transition: 'background 120ms ease-out' }}>{'<'}</span>
            <span style={{ width: 1, height: 20, background: 'hsl(var(--border))' }} />
            <span style={{ paddingLeft: 8, font: '600 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>$</span>
            <input value={threshold} onChange={(e) => setThreshold(e.target.value)} placeholder="impact" style={{ width: 80, padding: '9px 10px 9px 2px', border: 'none', font: '400 12px/1 Noto Sans,sans-serif', outline: 'none' }} />
          </div>
          <span onClick={onClose} className={motion.pressable} style={{ display: 'flex', cursor: 'pointer', padding: '0 4px' }}><CloseIcon size={13} /></span>
        </div>
        <div style={{ padding: '8px 22px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flex: 'none' }}>
          <span style={{ font: '400 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))' }}>
            {selecting ? `Untick the items to leave out. Showing ${filtered.length} of ${itemCount}` : `Showing ${filtered.length} of ${itemCount}`}
            {stillAffected !== null && stillAffected < items.length && (stillAffected === 0
              ? <> · <b style={{ color: 'hsl(var(--success))', fontWeight: 600 }}>all handled</b></>
              : <> · <b style={{ color: 'hsl(var(--warning))', fontWeight: 600 }}>{stillAffected} still affected</b></>)}
          </span>
          <span
            onClick={() => downloadItemsCsv(filtered)}
            className={`${motion.pressable} ${motion.btnSecondary}`}
            style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 11px', border: '1px solid hsl(var(--border))', borderRadius: 6, font: '600 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', cursor: 'pointer' }}
          >
            <DownloadIcon size={12} /> Download
          </span>
        </div>
        <div style={{ flex: 1, minHeight: 0, padding: '0 22px 20px' }}>
          {/* The plain table: a bare list of items, no fills, colours or column tools. */}
          <div data-table-frame className="rounded-lg border border-border bg-card">
            <div style={{ maxHeight: selecting ? 400 : 440, overflow: 'auto' }}>
              <Table variant="plain">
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
