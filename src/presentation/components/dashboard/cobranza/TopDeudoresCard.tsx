import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {TopDeudor} from '../../../../domain/entities/dashboardCobranza';
import {
  cardStyles,
  cobranzaColors,
  colors,
  formatMoneyFull,
} from '../dashboardTheme';

/** Tabla como el web: cliente (con último pago), saldo total y saldo vencido. */
export const TopDeudoresCard = ({deudores}: {deudores: TopDeudor[]}) => (
  <View style={cardStyles.card}>
    <Text style={cardStyles.title}>Top deudores</Text>

    <View style={[styles.row, styles.headerRow]}>
      <Text style={[styles.th, styles.colCliente]}>Cliente</Text>
      <Text style={[styles.th, styles.colMonto]}>Saldo total</Text>
      <Text style={[styles.th, styles.colMonto, {color: cobranzaColors.vencida}]}>
        S. vencido
      </Text>
    </View>

    {deudores.map((d, index) => (
      <View
        key={`${d.clienteId}-${index}`}
        style={[styles.row, index % 2 === 1 && styles.rowAlt]}>
        <View style={styles.colCliente}>
          <Text style={styles.cliente} numberOfLines={2}>
            {d.cliente}
          </Text>
          <Text style={styles.ultimoPago}>Últ. pago {d.ultimoPago || '—'}</Text>
        </View>
        <Text style={[styles.monto, styles.colMonto]} adjustsFontSizeToFit numberOfLines={1}>
          {formatMoneyFull(d.saldoTotal)}
        </Text>
        <Text
          style={[
            styles.monto,
            styles.colMonto,
            d.saldoVencido > 0 && {color: cobranzaColors.vencida},
          ]}
          adjustsFontSizeToFit
          numberOfLines={1}>
          {formatMoneyFull(d.saldoVencido)}
        </Text>
      </View>
    ))}
  </View>
);

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.grid,
    gap: 6,
  },
  headerRow: {
    marginTop: 12,
    backgroundColor: '#eef1f6',
    borderRadius: 6,
    borderBottomWidth: 0,
  },
  rowAlt: {backgroundColor: '#fafbfc'},
  th: {fontSize: 11, fontWeight: '700', color: '#3d4b63'},
  colCliente: {flex: 1},
  colMonto: {width: 98, textAlign: 'right'},
  cliente: {fontSize: 12, fontWeight: '600', color: colors.ink},
  ultimoPago: {fontSize: 10, color: colors.inkMuted, marginTop: 2},
  monto: {
    fontSize: 12,
    color: colors.ink,
    fontVariant: ['tabular-nums'],
  },
});
