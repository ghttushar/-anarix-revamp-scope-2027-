import { SortGlyph } from '@/components/tables/SortGlyph';
import { Header, SortDirection } from '@tanstack/react-table';
import { useCallback } from 'react';
import styles from '../custom-th.module.scss';

export interface ColumnSorterProps<T> {
  header: Header<T, unknown>;
  onSortHandler: (e: unknown, sortDirection: SortDirection) => void;
  /** Kept for callers; every table now shares one sort mark. */
  isNewDesign?: boolean;
}

export function ColumnSorter<T>(props: ColumnSorterProps<T>) {
  const { header, onSortHandler } = props;

  const sortDirection = header.column.getIsSorted();

  const handleAscendingSort = useCallback(
    (e: unknown) => {
      if (sortDirection !== 'asc') {
        onSortHandler(e, 'asc');
      }
    },
    [sortDirection, onSortHandler]
  );

  const handleDescendingSort = useCallback(
    (e: unknown) => {
      if (sortDirection !== 'desc') {
        onSortHandler(e, 'desc');
      }
    },
    [sortDirection, onSortHandler]
  );

  if (header.column.getCanSort() === false) return <span></span>;
  // one mark, the app's shared sort glyph: click sorts ascending, again descending
  return (
    <button
      type="button"
      className={styles.sortIcon}
      style={{ flexDirection: 'row', background: 'none', border: 0, padding: 2, cursor: 'pointer', borderRadius: 4 }}
      aria-label={sortDirection === 'asc' ? 'Sort descending' : 'Sort ascending'}
      title={sortDirection === 'asc' ? 'Sort descending' : 'Sort ascending'}
      onClick={(e) => (sortDirection === 'asc' ? handleDescendingSort(e) : handleAscendingSort(e))}
    >
      <SortGlyph active={!!sortDirection} dir={sortDirection || null} className={sortDirection ? undefined : 'opacity-50'} />
    </button>
  );
}

export default ColumnSorter;
