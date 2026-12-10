import React, {useMemo, useState} from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, {Circle, Line, Polyline, Rect} from 'react-native-svg';
import {RecuperacionMensual} from '../../../../domain/entities/dashboardCobranza';
import {
  cardStyles,
  cobranzaColors,
  colors,
  formatAxis,
  formatMoneyFull,
  formatPercent,
  niceStep,
} from '../dashboardTheme';

const Y_AXIS_WIDTH = 44;
const PLOT_HEIGHT = 200;
const X_LABEL_HEIGHT = 18;
const TOP_PAD = 6;
// Márgenes horizontales de la pantalla y de la tarjeta (16 + 16 por lado).
const HORIZONTAL_INSETS = 64;

// "Ene 2026" → "Ene"
const mesCorto = (mes: string) => mes.split(' ')[0] ?? mes;

/**
 * Como el web: barras agrupadas facturación (azul) / cobranza (verde)
 * y línea de cartera vencida (rojo). Dibujado a mano con SVG para que
 * la línea quede centrada en cada mes. Tocar un mes muestra su detalle.
 */
export const RecuperacionCard = ({data}: {data: RecuperacionMensual[]}) => {
  const {width} = useWindowDimensions();
  const [selected, setSelected] = useState(() =>
    data.reduce(
      (last, item, index) =>
        item.cobranza > 0 || item.facturacion > 0 ? index : last,
      0,
    ),
  );

  const plotWidth = width - HORIZONTAL_INSETS - Y_AXIS_WIDTH;
  const columnWidth = plotWidth / data.length;
  const barWidth = Math.max(Math.floor(columnWidth * 0.36), 2);
  const groupGap = 1;

  const {maxValue, ticks} = useMemo(() => {
    const max = Math.max(
      0,
      ...data.flatMap(d => [d.cobranza, d.facturacion, d.carteraVencida]),
    );
    const step = niceStep(max);
    const sections = Math.max(Math.ceil(max / step), 1);
    return {
      maxValue: sections * step,
      ticks: Array.from({length: sections + 1}, (_, i) => i * step),
    };
  }, [data]);

  const y = (v: number) => TOP_PAD + PLOT_HEIGHT - (v / maxValue) * PLOT_HEIGHT;
  const centerX = (i: number) => i * columnWidth + columnWidth / 2;

  const vencidaPoints = data
    .map((d, i) => `${centerX(i)},${y(d.carteraVencida)}`)
    .join(' ');

  const current = data[Math.min(selected, data.length - 1)];
  const efectividad =
    current.facturacion > 0
      ? (current.cobranza / current.facturacion) * 100
      : null;

  return (
    <View style={cardStyles.card}>
      <Text style={cardStyles.title}>Evolución de cobranza vs facturación</Text>
      <Text style={cardStyles.subtitle}>Toca un mes para ver el detalle</Text>

      <View style={styles.legendRow}>
        <LegendDot color={cobranzaColors.facturacion} label="Facturación" />
        <LegendDot color={cobranzaColors.cobranza} label="Cobranza" />
        <LegendDot color={cobranzaColors.vencida} label="Cartera vencida" />
      </View>

      <View style={styles.chart}>
        {/* Eje Y */}
        <View style={{width: Y_AXIS_WIDTH, height: TOP_PAD + PLOT_HEIGHT}}>
          {ticks.map(t => (
            <Text
              key={t}
              style={[styles.axisText, styles.yLabel, {top: y(t) - 6}]}>
              {formatAxis(t)}
            </Text>
          ))}
        </View>

        <View>
          <Svg width={plotWidth} height={TOP_PAD + PLOT_HEIGHT + 6}>
            {ticks.map(t => (
              <Line
                key={t}
                x1={0}
                x2={plotWidth}
                y1={y(t)}
                y2={y(t)}
                stroke={t === 0 ? colors.baseline : colors.grid}
                strokeWidth={1}
              />
            ))}
            {/* Fondo del mes seleccionado */}
            <Rect
              x={selected * columnWidth}
              y={TOP_PAD}
              width={columnWidth}
              height={PLOT_HEIGHT}
              fill="#e8eef8"
            />
            {data.map((d, i) => {
              const x0 = centerX(i) - barWidth - groupGap;
              const x1 = centerX(i) + groupGap;
              return (
                <React.Fragment key={`${d.orden}-${i}`}>
                  <Rect
                    x={x0}
                    y={y(d.facturacion)}
                    width={barWidth}
                    height={Math.max(y(0) - y(d.facturacion), 0)}
                    fill={cobranzaColors.facturacion}
                  />
                  <Rect
                    x={x1}
                    y={y(d.cobranza)}
                    width={barWidth}
                    height={Math.max(y(0) - y(d.cobranza), 0)}
                    fill={cobranzaColors.cobranza}
                  />
                </React.Fragment>
              );
            })}
            <Polyline
              points={vencidaPoints}
              fill="none"
              stroke={cobranzaColors.vencida}
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {data.map((d, i) => (
              <Circle
                key={`p-${d.orden}-${i}`}
                cx={centerX(i)}
                cy={y(d.carteraVencida)}
                r={i === selected ? 4.5 : 3}
                fill={cobranzaColors.vencida}
              />
            ))}
          </Svg>

          {/* Eje X */}
          <View style={styles.xAxis}>
            {data.map((d, i) => (
              <Text
                key={`x-${d.orden}-${i}`}
                style={[
                  styles.axisText,
                  styles.xLabel,
                  {width: columnWidth},
                  i === selected && styles.xLabelSelected,
                ]}
                numberOfLines={1}>
                {mesCorto(d.mes)}
              </Text>
            ))}
          </View>

          {/* Columnas táctiles de alto completo */}
          <View style={styles.touchLayer}>
            {data.map((d, i) => (
              <Pressable
                key={`t-${d.orden}-${i}`}
                style={{width: columnWidth}}
                onPress={() => setSelected(i)}
                accessibilityRole="button"
                accessibilityState={{selected: i === selected}}
                accessibilityLabel={`${d.mes}: facturación ${formatMoneyFull(
                  d.facturacion,
                )}, cobranza ${formatMoneyFull(
                  d.cobranza,
                )}, cartera vencida ${formatMoneyFull(d.carteraVencida)}`}
              />
            ))}
          </View>
        </View>
      </View>

      {/* Detalle del mes seleccionado */}
      <View style={styles.detail}>
        <View style={styles.detailHeader}>
          <Text style={styles.detailMonth}>{current.mes}</Text>
          <Text style={styles.detailPct}>
            {efectividad === null
              ? 'Sin facturación'
              : `${formatPercent(efectividad)} cobrado`}
          </Text>
        </View>
        <DetailRow
          color={cobranzaColors.facturacion}
          label="Facturación"
          value={current.facturacion}
        />
        <DetailRow
          color={cobranzaColors.cobranza}
          label="Cobranza"
          value={current.cobranza}
        />
        <DetailRow
          color={cobranzaColors.vencida}
          label="Cartera vencida"
          value={current.carteraVencida}
        />
      </View>
    </View>
  );
};

const LegendDot = ({color, label}: {color: string; label: string}) => (
  <View style={styles.legendItem}>
    <View style={[styles.legendSwatch, {backgroundColor: color}]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const DetailRow = ({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: number;
}) => (
  <View style={styles.detailRow}>
    <View style={[styles.legendSwatch, {backgroundColor: color}]} />
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={[styles.detailValue, {color}]}>{formatMoneyFull(value)}</Text>
  </View>
);

const styles = StyleSheet.create({
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 12,
    marginBottom: 10,
  },
  legendItem: {flexDirection: 'row', alignItems: 'center', gap: 6},
  legendSwatch: {width: 14, height: 4, borderRadius: 2},
  legendText: {fontSize: 11, fontWeight: '600', color: '#3d4b63'},
  chart: {flexDirection: 'row'},
  axisText: {fontSize: 9, color: colors.inkMuted},
  yLabel: {position: 'absolute', right: 4, textAlign: 'right'},
  xAxis: {flexDirection: 'row', height: X_LABEL_HEIGHT},
  xLabel: {textAlign: 'center'},
  xLabelSelected: {color: colors.ink, fontWeight: '700'},
  touchLayer: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    flexDirection: 'row',
  },
  detail: {
    marginTop: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: '#f4f6fa',
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  detailMonth: {fontSize: 16, fontWeight: '700', color: colors.ink},
  detailPct: {fontSize: 12, fontWeight: '600', color: colors.inkSecondary},
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 6,
  },
  detailLabel: {flex: 1, fontSize: 13, color: colors.inkSecondary},
  detailValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
