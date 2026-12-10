/* Hallmark · pre-emit critique: P5 H5 E5 S5 R5 V4
 * Hallmark · redesign (polish) · tokens: vistas de almacén y productos · genre: modern-minimal · theme: app (seylMovil light)
 * tone: utilitarian/technical · anchor hue: blue #2563EB (igual que Central Ventas / Surtido / selects)
 * states: default · pressed · focus · disabled · loading · error · success
 * Tokens bloqueados: todo color/fuente de las vistas rediseñadas sale de aquí.
 */
import { Platform } from 'react-native';

export const T = {
  // Superficies (mismo sistema slate que CustomDrawerContent / ViajesAsignados)
  surface: '#FFFFFF',
  sunken: '#F8FAFC',
  tint: '#F1F5F9',
  line: '#E2E8F0',
  lineStrong: '#D1D5DB',
  scrim: 'rgba(15, 23, 42, 0.45)',

  // Texto
  ink: '#0F172A',
  inkSoft: '#334155',
  muted: '#64748B',
  faint: '#94A3B8',

  // Acento de la app (mismo azul que Central Ventas, Surtido y los selects)
  accent: '#2563EB',
  accentSoft: '#EFF6FF',
  accentInk: '#1D4ED8', // texto de acento sobre accentSoft (≥ 4.5:1)
  onAccent: '#FFFFFF',
  onAccentMuted: '#EFF6FF', // texto secundario sobre accent (4.7:1)
  onAccentSoft: 'rgba(255, 255, 255, 0.16)', // chips/botones sobre accent

  // Semánticos
  warn: '#B45309',
  warnSoft: '#FEF3C7',
  ok: '#047857',
  okSoft: '#D1FAE5',
  danger: '#B91C1C',
  dangerSoft: '#FEE2E2',

  mono: Platform.select({ ios: 'Menlo', android: 'monospace' }) as string,

  radius: { sm: 8, md: 12, lg: 16, pill: 999 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 },
};
