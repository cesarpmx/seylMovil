import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {AgingCartera} from '../../../../domain/entities/dashboardCobranza';
import {
  cardStyles,
  cobranzaColors,
  colors,
  formatMoneyFull,
  formatPercent,
} from '../dashboardTheme';

const colorRango = (index: number) =>
  cobranzaColors.aging[Math.min(index, cobranzaColors.aging.length - 1)];

/** Como el web: barra apilada por rango + monto y % de cada rango + total. */
export const AgingCard = ({rangos}: {rangos: AgingCartera[]}) => {
  const total = rangos.reduce((sum, r) => sum + r.saldo, 0);

  return (
    <View style={cardStyles.card}>
      <Text style={cardStyles.title}>Aging de cartera</Text>

      {/* Barra apilada */}
      <View style={styles.bar}>
        {rangos.map((r, index) =>
          r.saldo > 0 ? (
            <View
              key={`${index}-${r.rango}`}
              style={[
                styles.segment,
                {flexGrow: r.porcentaje, backgroundColor: colorRango(index)},
              ]}>
              {r.porcentaje >= 15 ? (
                <Text style={styles.segmentText} numberOfLines={1}>
                  {formatPercent(r.porcentaje)}
                </Text>
              ) : null}
            </View>
          ) : null,
        )}
      </View>

      {/* Detalle por rango */}
      {rangos.map((r, index) => (
        <View key={`${index}-${r.rango}`} style={styles.row}>
          <View style={[styles.swatch, {backgroundColor: colorRango(index)}]} />
          <Text style={styles.rango}>{r.rango}</Text>
          <Text style={styles.amount}>{formatMoneyFull(r.saldo)}</Text>
          <Text style={styles.share}>{formatPercent(r.porcentaje)}</Text>
        </View>
      ))}

      <Text style={styles.total}>Total cartera: {formatMoneyFull(total)}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    height: 22,
    borderRadius: 6,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 6,
    backgroundColor: colors.grid,
  },
  segment: {
    flexBasis: 0,
    minWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  segmentText: {fontSize: 11, fontWeight: '700', color: '#ffffff'},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.grid,
  },
  swatch: {width: 10, height: 10, borderRadius: 3, marginRight: 8},
  rango: {flex: 1, fontSize: 13, fontWeight: '600', color: '#3d4b63'},
  amount: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  share: {
    width: 52,
    textAlign: 'right',
    fontSize: 12,
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
  total: {
    marginTop: 12,
    textAlign: 'center',
    fontSize: 14,
    fontWeight: '700',
    color: colors.ink,
  },
});
