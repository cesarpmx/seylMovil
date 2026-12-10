import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import {CobranzaKpis} from '../../../../domain/entities/dashboardCobranza';
import {colors, formatMoneyFull, formatPercent} from '../dashboardTheme';

const MESES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

// "2026-08-20 / 2026-12-09" → "20 Ago – 09 Dic 2026"
const formatPeriodo = (periodo: string) => {
  const partes = (periodo ?? '').split('/').map(p => p.trim().split('-'));
  if (partes.length !== 2 || partes.some(p => p.length !== 3)) {
    return periodo;
  }
  const [[a1, m1, d1], [a2, m2, d2]] = partes;
  const mes1 = MESES[Number(m1) - 1];
  const mes2 = MESES[Number(m2) - 1];
  if (!mes1 || !mes2) {
    return periodo;
  }
  const inicio = a1 === a2 ? `${d1} ${mes1}` : `${d1} ${mes1} ${a1}`;
  return `${inicio} – ${d2} ${mes2} ${a2}`;
};

interface Props {
  periodo: string;
  kpis: CobranzaKpis;
  /** Texto corto a la derecha del período (ej. empresa consultada). */
  etiqueta?: string;
}

/**
 * Montos completos ($63,856,322.61). Si no caben, adjustsFontSizeToFit
 * reduce la fuente en lugar de cortar o abreviar el número.
 */
export const CobranzaKpiHeader = ({periodo, kpis, etiqueta}: Props) => {
  const pctVencida = Math.min(Math.max(kpis.porcentajeCarteraVencida, 0), 100);

  return (
    <View style={styles.hero}>
      {/* Fondo absoluto: con padding/hijos dentro, el gradiente recorta el contenido en iOS. */}
      <LinearGradient
        colors={[colors.heroStart, colors.heroEnd]}
        start={{x: 0, y: 0}}
        end={{x: 1, y: 1}}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.topRow}>
        <Text style={styles.periodo}>{formatPeriodo(periodo)}</Text>
        {etiqueta ? (
          <Text style={styles.badge} numberOfLines={1}>
            {etiqueta}
          </Text>
        ) : null}
      </View>

      <Text style={styles.heroLabel}>Cartera total</Text>
      <Text
        style={styles.heroValue}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        numberOfLines={1}>
        {formatMoneyFull(kpis.carteraTotal)}
      </Text>

      {/* Proporción vencida de la cartera */}
      <View style={styles.vencidaRow}>
        <Text style={styles.vencidaLabel}>Vencida</Text>
        <Text
          style={styles.vencidaValue}
          adjustsFontSizeToFit
          minimumFontScale={0.7}
          numberOfLines={1}>
          {formatMoneyFull(kpis.carteraVencida)} ·{' '}
          {formatPercent(kpis.porcentajeCarteraVencida)}
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, {width: `${pctVencida}%`}]} />
      </View>

      <View style={styles.tiles}>
        {/* Más ancho: es el único monto de las tres. */}
        <Tile
          label="Recuperación del mes"
          value={formatMoneyFull(kpis.recuperacionMes)}
          style={styles.tileWide}
        />
        <View style={styles.divider} />
        <Tile label="Facturas vencidas" value={String(kpis.facturasVencidas)} />
        <View style={styles.divider} />
        <Tile label="Clientes en riesgo" value={String(kpis.clientesEnRiesgo)} />
      </View>
    </View>
  );
};

const Tile = ({
  label,
  value,
  style,
}: {
  label: string;
  value: string;
  style?: object;
}) => (
  <View style={[styles.tile, style]}>
    <Text
      style={styles.tileValue}
      adjustsFontSizeToFit
      minimumFontScale={0.6}
      numberOfLines={1}>
      {value}
    </Text>
    <Text style={styles.tileLabel} numberOfLines={2}>
      {label}
    </Text>
  </View>
);

const styles = StyleSheet.create({
  hero: {
    borderRadius: 20,
    padding: 20,
    marginBottom: 12,
    overflow: 'hidden',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  periodo: {flexShrink: 1, color: '#ffffff', fontSize: 13, fontWeight: '600'},
  badge: {
    maxWidth: '50%',
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    overflow: 'hidden',
  },
  heroLabel: {color: '#cde2fb', fontSize: 14, marginTop: 16},
  heroValue: {
    color: '#ffffff',
    fontSize: 40,
    fontWeight: '800',
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  vencidaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 10,
  },
  vencidaLabel: {color: '#cde2fb', fontSize: 12},
  vencidaValue: {
    flexShrink: 1,
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 6,
    borderRadius: 3,
    marginTop: 6,
    backgroundColor: 'rgba(255,255,255,0.22)',
    overflow: 'hidden',
  },
  fill: {height: '100%', borderRadius: 3, backgroundColor: '#ffb38f'},
  tiles: {
    flexDirection: 'row',
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.35)',
  },
  tile: {flex: 1},
  tileWide: {flex: 1.8},
  divider: {
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.35)',
    marginHorizontal: 10,
  },
  tileValue: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tileLabel: {color: '#cde2fb', fontSize: 11, marginTop: 2},
});
