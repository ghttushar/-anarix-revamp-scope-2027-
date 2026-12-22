import { createTheme, ThemeProvider } from '@mui/material/styles';
import { useMemo, type ReactNode } from 'react';
import { useTheme as useAppTheme } from '@/contexts/ThemeContext';
import { useColourMode, useHighContrast } from '@/lib/colourMode';
import { getLegacyPortalRoot } from './legacy-portal';
import { useNpRem } from './np-rem';

/** This app's root font size (frontend/src/index.css). */
const APP_ROOT_PX = 18;

/** A theme token ("240 6% 12%") as a colour MUI can parse and do maths on ("hsl(240, 6%, 12%)"). */
function token(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();
  const m = raw.match(/^([\d.]+)\s+([\d.]+)%\s+([\d.]+)%$/);
  return m ? `hsl(${m[1]}, ${m[2]}%, ${m[3]}%)` : fallback;
}

/**
 * anarix-ui renders MUI with the default theme against an 11px root. MUI writes its typography in rem, so here the
 * theme's htmlFontSize is scaled so every MUI rem value comes out at the same pixel size it has in anarix-ui.
 * MUI's popovers, poppers and modals also render into the scoped portal root (see legacy-portal.ts).
 *
 * `themed` pages (Glance, Signals, Campaign Creator) follow light / dark: in dark mode their MUI parts (selects, menus,
 * disabled text) take the app's own text, surface and border colours instead of MUI's default black-on-white.
 */
export function LegacyMuiTheme({ children, themed = false }: { children: ReactNode; themed?: boolean }) {
  const rem = useNpRem();
  const { resolvedTheme } = useAppTheme();
  const dark = themed && resolvedTheme === 'dark';
  // Standard light keeps MUI's own colours; dark, high contrast and the colour vision modes take the app's.
  const mode = useColourMode();
  const highContrast = useHighContrast();
  const own = themed && (dark || mode !== 'standard' || highContrast);
  const theme = useMemo(
    () =>
      createTheme({
        typography: { htmlFontSize: (16 * APP_ROOT_PX) / rem },
        ...(own
          ? {
              palette: {
                mode: dark ? ('dark' as const) : ('light' as const),
                primary: { main: token('primary', '#4a62d9') },
                text: {
                  primary: token('foreground', '#f0f0ff'),
                  secondary: token('muted-foreground', '#a0a3b8'),
                  disabled: token('text-faint', '#6e7590'),
                },
                background: { paper: token('card', '#1b1b22'), default: token('background', '#121218') },
                divider: token('border', '#2c2c36'),
              },
            }
          : null),
        components: {
          MuiPopover: { defaultProps: { container: getLegacyPortalRoot } },
          MuiPopper: { defaultProps: { container: getLegacyPortalRoot } },
          MuiModal: { defaultProps: { container: getLegacyPortalRoot } },
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mode and highContrast change what token() reads
    [rem, dark, own, mode, highContrast],
  );
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
}
