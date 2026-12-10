export interface CobranzaKpis {
  carteraTotal: number;
  carteraVencida: number;
  porcentajeCarteraVencida: number;
  facturasVencidas: number;
  recuperacionMes: number;
  clientesEnRiesgo: number;
}

export interface AgingCartera {
  rango: string;
  saldo: number;
  porcentaje: number;
}

export interface TopDeudor {
  clienteId: number;
  cliente: string;
  saldoTotal: number;
  saldoVencido: number;
  diasPromedio: number;
  riesgo: string; // "Bajo" | "Medio" | "Alto"
  ultimoPago: string; // ej. "08 Dic 2026"
}

export interface RecuperacionMensual {
  mes: string; // ej. "Ene 2026"
  orden: number; // yyyymm
  facturacion: number;
  cobranza: number;
  carteraVencida: number;
}

export interface ConcentracionRiesgo {
  top5Saldo: number;
  restoSaldo: number;
  porcentajeTop5: number;
  porcentajeResto: number;
}

export interface DashboardCobranza {
  periodo: string; // "yyyy-MM-dd / yyyy-MM-dd"
  kpis: CobranzaKpis;
  agingCartera: AgingCartera[];
  topDeudores: TopDeudor[];
  recuperacionMensual: RecuperacionMensual[];
  concentracionRiesgo: ConcentracionRiesgo;
}
