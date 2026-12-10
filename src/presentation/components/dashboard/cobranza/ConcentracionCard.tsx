import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {PieChart} from 'react-native-gifted-charts';
import {ConcentracionRiesgo} from '../../../../domain/entities/dashboardCobranza';
import {
  cardStyles,
  cobranzaColors,
  colors,
  formatMoneyFull,
  formatPercent,
} from '../dashboardTheme';

/** Dona como el web: top 5 deudores (rojo) vs. resto de cartera (naranja). */
export const ConcentracionCard = ({data}: {data: ConcentracionRiesgo}) => {
  const slices = [
    {value: data.porcentajeTop5, color: cobranzaColors.vencida},
    {value: data.porcentajeResto, color: cobranzaColors.alerta},
  ];

  return (
    <View style={cardStyles.card}>
      <Text style={cardStyles.title}>Concentración de riesgo</Text>

      <View style={styles.chart}>
        <PieChart
          data={slices}
          donut
          radius={84}
          innerRadius={44}
          innerCircleColor={colors.card}
          strokeColor={colors.card}
          strokeWidth={2}
          centerLabelComponent={() => (
            <View style={styles.center}>
              <Text style={styles.centerValue}>
                {formatPercent(data.porcentajeTop5)}
              </Text>
              <Text style={styles.centerLabel}>Top 5</Text>
            </View>
          )}
        />
      </View>

      <Row
        color={cobranzaColors.vencida}
        label="Top 5 deudores"
        monto={data.top5Saldo}
        pct={data.porcentajeTop5}
      />
      <Row
        color={cobranzaColors.alerta}
        label="Resto de cartera"
        monto={data.restoSaldo}
        pct={data.porcentajeResto}
      />
    </View>
  );
};

const Row = ({
  color,
  label,
  monto,
  pct,
}: {
  color: string;
  label: string;
  monto: number;
  pct: number;
}) => (
  <View style={styles.row}>
    <View style={[styles.swatch, {backgroundColor: color}]} />
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.amount}>{formatMoneyFull(monto)}</Text>
    <Text style={styles.share}>{formatPercent(pct)}</Text>
  </View>
);

const styles = StyleSheet.create({
  chart: {alignItems: 'center', marginVertical: 16},
  center: {alignItems: 'center'},
  centerValue: {fontSize: 18, fontWeight: '800', color: colors.ink},
  centerLabel: {fontSize: 10, color: colors.inkSecondary},
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.grid,
  },
  swatch: {width: 10, height: 10, borderRadius: 3, marginRight: 8},
  label: {flex: 1, fontSize: 13, color: colors.ink},
  amount: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
  share: {
    width: 56,
    textAlign: 'right',
    fontSize: 12,
    color: colors.inkSecondary,
    fontVariant: ['tabular-nums'],
  },
});
