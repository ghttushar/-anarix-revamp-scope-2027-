import CustomBadge from '@legacy/app/components/common/custom-badge/custom-badge';
import Dropdown, { type IDropdownItem } from '@legacy/app/components/common/dropdown/dropdown';
import InfoIcon from '@legacy/app/components/common/info-icon/info-icon';
import styles from '@legacy/app/components/common/sub-header/sub-header.module.scss';
import { DateRangePicker, withStandardPresets } from '@/components/kit/DatePicker';
import { customRangeFilterOption } from '@legacy/constants';
import { range as defaultRangeOptions } from '@legacy/constants/advertising-filter.constants';
import { DropdownLabelEnum } from '@legacy/enums/index.enums';
import { MarketplaceEnum, Range } from '@legacy/enums/serp.enums';
import type { TimezoneEnum } from '@legacy/enums/timezone.enums';
import { TooltipPlacement } from '@legacy/enums/tooltip-texts.enums';
import type { IDateRange } from '@legacy/interfaces/serp.interface';
import { useAppSelector } from '@legacy/redux/hooks';
import { selectAdvertisingAccount } from '@legacy/redux/slices/auth/auth.slice';
import { formatDate, isIndefiniteDate } from '@legacy/utils';
import { getTodayByTimeZone } from '@legacy/utils/datetime.utils';
import { format, isValid, parseISO } from 'date-fns';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

/**
 * The page header strip from anarix-ui (`common/sub-header`): page title, its info tooltip and the header dropdowns.
 * In anarix-ui the strip also carried the Aan button, notification bell and profile menu; in this app those live in
 * the app's own shell, so only the page's part of the strip is kept. Pages set it through a context instead of Redux.
 */
export interface ISubHeaderDataItem {
  selectedItem: IDropdownItem<string>;
  setSelectedItem: (value: IDropdownItem<string>) => void;
  label: string;
  options: IDropdownItem<string>[];
  prefixElement?: JSX.Element;
  flagElement?: JSX.Element;
  disabled?: boolean;
  /** Date range items (label DATE_RANGE): the custom range and its setter. */
  customDateRange?: IDateRange;
  handleSetCustomDateRangeForModal?: (dateRange: IDateRange) => void;
  timeZone?: TimezoneEnum;
}

export interface ISubHeaderProps {
  title: string;
  titleTooltip: string;
  isDropdownRequired?: boolean;
  dropdownOptions: ISubHeaderDataItem[];
  goBackButton?: boolean;
  defaultPreset?: IDropdownItem<string>;
  selectedCustomDateRange?: IDateRange;
}

type SetSubHeader = (options: ISubHeaderProps) => void;

const SubHeaderContext = createContext<{ options: ISubHeaderProps | null; setOptions: SetSubHeader } | null>(null);

export function LegacySubHeaderProvider({ children }: { children: ReactNode }) {
  const [options, setOptions] = useState<ISubHeaderProps | null>(null);
  return <SubHeaderContext.Provider value={{ options, setOptions }}>{children}</SubHeaderContext.Provider>;
}

/** The replacement for anarix-ui's `dispatch(setSubheaderOptions(...))`. */
export function useSetSubHeader(): SetSubHeader {
  const ctx = useContext(SubHeaderContext);
  if (!ctx) throw new Error('useSetSubHeader must be used inside LegacySubHeaderProvider');
  return ctx.setOptions;
}

const getTitleCaseString = (value: string) =>
  value
    .split(' ')
    .map((word) => (word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word))
    .join(' ');

export function LegacySubHeader() {
  const ctx = useContext(SubHeaderContext);
  const options = ctx?.options;
  if (!options) return null;
  const { title, titleTooltip, isDropdownRequired = false, dropdownOptions, defaultPreset, selectedCustomDateRange } = options;

  return (
    <div
      className={styles.subHeader}
      style={{ marginTop: 'calc(-0.2 * var(--np-rem))', height: 'auto', width: '100%', transition: 'width 0.2s ease-in', backgroundColor: 'hsl(var(--background))' }}
      data-test="sub-header"
    >
      <div className={styles.subHeaderContent}>
        <div data-test="page-name" className={styles.subHeaderTitle}>
          <span className="flex">
            <CustomBadge
              badgeContent={'Beta'}
              invisible={true}
              customBadgeStyles={{ width: 'fit-content', right: 'calc(1.5 * var(--np-rem))', padding: 'calc(0.4 * var(--np-rem))' }}
            >
              {title}
            </CustomBadge>
            {title ? (
              <InfoIcon
                title={titleTooltip || title}
                position={TooltipPlacement.Right}
                customIconStyles={{ height: 'auto', width: 'calc(1.6 * var(--np-rem))' }}
              />
            ) : null}
          </span>
          <span className={styles.subHeaderSubTitle}></span>
        </div>
        <div className={styles.subHeaderFilter}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 'calc(0.8 * var(--np-rem))' }}>
            {isDropdownRequired
              ? dropdownOptions.map((item, index) =>
                  item.label === DropdownLabelEnum.DATE_RANGE && item.handleSetCustomDateRangeForModal ? (
                    <LegacyDateRangeChip
                      key={`${item.label}-${index}`}
                      item={item}
                      defaultPreset={defaultPreset}
                      selectedCustomDateRange={selectedCustomDateRange}
                    />
                  ) : (
                  <div key={`${item.label}-${index}`} data-test={`marketplace-header-${item.label}`} className={styles.singleDropdown}>
                    <Dropdown
                      label={getTitleCaseString(item.label)}
                      options={item.options}
                      selected={item.selectedItem}
                      onSelect={item.setSelectedItem}
                      width={item.label === DropdownLabelEnum.AD_TYPE ? 'calc(16 * var(--np-rem))' : 'calc(24 * var(--np-rem))'}
                      height="calc(3.2 * var(--np-rem))"
                      customDateRange={{ startDate: '', endDate: '' }}
                      prefixElement={item.prefixElement}
                      flagElement={item.flagElement}
                      dropShadow={true}
                      disabled={item.disabled}
                    />
                  </div>
                  )
                )
              : null}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Date range: the app's compact range picker, fed by the legacy IDateRange / preset data ---------- */

type KitRange = { from: Date; to: Date };

const ISO = 'yyyy-MM-dd';
/** "YYYY-MM-DD" (legacy IDateRange) -> local Date; an unparsable string falls back to `fallback`. */
const toDate = (s: string | undefined, fallback: Date): Date => {
  if (!s) return fallback;
  const d = parseISO(s.slice(0, 10));
  return isValid(d) ? d : fallback;
};
const toIDateRange = (r: KitRange): IDateRange => ({ startDate: format(r.from, ISO), endDate: format(r.to, ISO) });
const toKitRange = (r: IDateRange): KitRange => {
  const from = toDate(r.startDate, new Date());
  // No end date (or the indefinite 9999-12-31 marker) shows as a one-day range: a kit range always has an end.
  const to = isIndefiniteDate(r.endDate) ? from : toDate(r.endDate, from);
  return { from, to };
};

/**
 * Replaces CustomDateRangePickerWrapper in the sub-header. The shown value follows the old wrapper's rule (no
 * storage): the preset is the option matching `defaultPreset` (else `defaultPreset` itself); a custom preset shows
 * `selectedCustomDateRange`, any other preset is resolved with `formatDate`. On Apply, a range equal to one of the
 * item's presets goes to `setSelectedItem(preset)` (as picking that preset did); anything else goes to
 * `handleSetCustomDateRangeForModal`, as the old custom-range Apply did.
 */
function LegacyDateRangeChip({
  item,
  defaultPreset = defaultRangeOptions[2],
  selectedCustomDateRange,
}: {
  item: ISubHeaderDataItem;
  defaultPreset?: IDropdownItem<string>;
  selectedCustomDateRange?: IDateRange;
}) {
  const account = useAppSelector(selectAdvertisingAccount);
  const marketplace = (account?.marketplace ?? MarketplaceEnum.AMAZON) as MarketplaceEnum;
  const { options, timeZone } = item;

  const current = useMemo(() => {
    if (options.length === 0) {
      const r = selectedCustomDateRange ?? formatDate(defaultPreset.value, marketplace, timeZone);
      return { preset: customRangeFilterOption as IDropdownItem<string>, range: r };
    }
    const match = options.find((o) => o.value === defaultPreset.value) ?? defaultPreset;
    if (match.value === Range.CUSTOM_RANGE && selectedCustomDateRange?.startDate) {
      return { preset: match, range: selectedCustomDateRange };
    }
    const preset = match.isDisabled ? defaultPreset : match;
    return { preset, range: formatDate(preset.value, marketplace, timeZone) };
  }, [options, defaultPreset, selectedCustomDateRange, marketplace, timeZone]);

  const value = useMemo(() => toKitRange(current.range), [current.range]);

  const onChange = (r: KitRange) => {
    const next = toIDateRange(r);
    const preset = options.find((o) => {
      if (o.value === Range.CUSTOM_RANGE || o.isDisabled) return false;
      const p = formatDate(o.value, marketplace, timeZone);
      return p.startDate === next.startDate && p.endDate === next.endDate;
    });
    if (preset) item.setSelectedItem(preset);
    else item.handleSetCustomDateRangeForModal?.(next);
  };

  const presetLabel = current.preset.value === Range.CUSTOM_RANGE ? undefined : current.preset.label;
  // the page's own presets (they end yesterday, as the data does), so picking one goes back as that preset
  const legacyPresets = useMemo(
    () =>
      options
        .filter((o) => o.value !== Range.CUSTOM_RANGE && !o.isDisabled)
        .map((o) => ({ label: o.label, get: () => toKitRange(formatDate(o.value, marketplace, timeZone)) })),
    [options, marketplace, timeZone],
  );

  return (
    <div data-test="custom-date-range-picker-wrapper" style={{ display: 'flex', flexDirection: 'column' }}>
      <span
        style={{
          fontWeight: 400,
          fontSize: 'calc(1.2 * var(--np-rem))',
          marginBottom: 'calc(0.2 * var(--np-rem))',
          color: item.disabled ? 'hsl(var(--text-faint))' : 'hsl(var(--muted-foreground))',
        }}
      >
        Date Range
      </span>
      <DateRangePicker
        variant="chip"
        value={value}
        onChange={onChange}
        label={presetLabel}
        align="end"
        disabled={{ after: getTodayByTimeZone(timeZone) }}
        presets={withStandardPresets(legacyPresets)}
      />
    </div>
  );
}
