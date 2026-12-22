import { asInk, withAlpha } from '@legacy/lib/with-alpha';
import type { PrototypeAlert, AlertSource } from '@legacy/constants/signals/prototype-data';
import { Badge as MarketplaceBadge } from './marketplace-glyph';
import { SourceBadge, GoogleMeetMark, toRowSource, rowSourceLabel, type RowSource } from './source-icon';
import { HoverTip } from './hover-tip';

/**
 * The badge/marketplace/source strip shared verbatim by the Alerts list row and the
 * detail card header, so the two never drift into different icon systems.
 */
export function AlertBadgeRow({ al, size = 20, showTime = true, showAccount = false }: { al: PrototypeAlert; size?: number; showTime?: boolean; showAccount?: boolean }) {
  const origins: AlertSource[] = al.originTypes && al.originTypes.length > 0 ? al.originTypes : [al.originType ?? 'anarix'];
  const rowSources = Array.from(new Set(origins.map(toRowSource).filter((s): s is RowSource => s !== null)));
  // A row already showing a "meeting" source badge doesn't also need the separate meeting-link glyph — same icon, redundant.
  const showMeetingGlyph = al.hasMeeting && !rowSources.includes('meeting');
  const iconSize = Math.round(size * 0.9);
  const iconBox = Math.round(size * 1.2);
  const overlap = Math.round(size * 0.3);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 'none' }}>
        {al.priority !== 'Low' && (
          <span style={{ padding: '3px 8px', borderRadius: 5, background: withAlpha(al.priorityDot, '1a'), font: '700 10px/1 Noto Sans,sans-serif', letterSpacing: '0.04em', textTransform: 'uppercase' as const, color: asInk(al.priorityDot), flex: 'none' }}>{al.priority}</span>
        )}
        <span style={{ padding: '3px 8px', borderRadius: 5, border: '1px solid hsl(var(--primary) / 0.14)', background: 'hsl(var(--card))', font: '600 10px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', flex: 'none', whiteSpace: 'nowrap' as const }}>{al.category}</span>
      </div>
      <span style={{ width: 1, height: 14, background: 'hsl(var(--border))', flex: 'none' }} />
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '2px 10px 2px 2px', borderRadius: 7, background: 'hsl(var(--fill-quiet, var(--line-2)))', flex: 'none' }}>
        <MarketplaceBadge brand={al.mpBrand} size={size} style={{ borderRadius: 7 }} />
        <span style={{ font: '700 11px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-body))', whiteSpace: 'nowrap' as const }}>{al.mpCountry}{showAccount ? ` · ${al.account}` : ''}</span>
      </span>
      {/* On the detail card (showAccount), the time joins this same line right after the account instead of being pushed to the row's far edge. */}
      {showTime && showAccount && (
        <>
          <span style={{ width: 1, height: 14, background: 'hsl(var(--border))', flex: 'none' }} />
          <span style={{ font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))', whiteSpace: 'nowrap' as const, flex: 'none' }}>{al.time}</span>
        </>
      )}
      <span style={{ width: 1, height: 14, background: 'hsl(var(--border))', flex: 'none' }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flex: 'none' }}>
        {rowSources.length > 0 && (
          <HoverTip label={rowSources.map(rowSourceLabel).join(' + ')}>
            <span style={{ display: 'flex', alignItems: 'center' }}>
              {rowSources.map((s, i) => (
                <SourceBadge key={s} source={s} size={size} style={{ position: 'relative', marginLeft: i === 0 ? 0 : -overlap, zIndex: rowSources.length - i }} />
              ))}
            </span>
          </HoverTip>
        )}
        {showMeetingGlyph && (
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: iconBox, height: iconBox, flex: 'none' }}>
            <GoogleMeetMark size={iconSize} />
          </span>
        )}
      </div>
      {showTime && !showAccount && (
        <span style={{ marginLeft: 'auto', font: '400 12px/1 Noto Sans,sans-serif', color: 'hsl(var(--text-faint))', whiteSpace: 'nowrap' as const, flex: 'none' }}>{al.time}</span>
      )}
    </div>
  );
}
