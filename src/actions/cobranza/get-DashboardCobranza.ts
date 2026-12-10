import { loginApi } from '../../config/api/loginApi';
import { DashboardCobranza } from '../../domain/entities/dashboardCobranza';

interface Params {
  empresa: string | number;
  almacen: string;
  fechafin: string; // dd-MM-yyyy
  diasAtras: string | number;
}

// El backend manda "" en vez de [] / {} cuando no hay datos.
const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
const asNumber = (v: unknown) => Number(v) || 0;

export const getDashboardCobranza = async ({
  empresa,
  almacen,
  fechafin,
  diasAtras,
}: Params): Promise<DashboardCobranza> => {
  // tipocom va fijo en "I" como en el web (CentralCobranza.java); sin él el
  // servicio no regresa los datos correctos. Los filtros vacíos no se envían.
  // Sin URLSearchParams: el polyfill de RN no lo implementa completo.
  const query = Object.entries({
    empresa,
    almacen,
    fechafin,
    diasatras: diasAtras,
    tipocom: 'I',
  })
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  const url = `/dashboards/cobranza/?${query}`;

  try {
    const { data } = await loginApi.get<DashboardCobranza>(url);
    const k = data?.kpis;
    const c = data?.concentracionRiesgo;

    // Normaliza para que la vista no truene si algo viene vacío/null.
    return {
      periodo: data?.periodo ?? '',
      kpis: {
        carteraTotal: asNumber(k?.carteraTotal),
        carteraVencida: asNumber(k?.carteraVencida),
        porcentajeCarteraVencida: asNumber(k?.porcentajeCarteraVencida),
        facturasVencidas: asNumber(k?.facturasVencidas),
        recuperacionMes: asNumber(k?.recuperacionMes),
        clientesEnRiesgo: asNumber(k?.clientesEnRiesgo),
      },
      agingCartera: asArray(data?.agingCartera),
      topDeudores: asArray(data?.topDeudores),
      // Orden cronológico garantizado aunque el backend cambie el orden.
      recuperacionMensual: asArray<DashboardCobranza['recuperacionMensual'][number]>(
        data?.recuperacionMensual,
      ).sort((a, b) => a.orden - b.orden),
      concentracionRiesgo: {
        top5Saldo: asNumber(c?.top5Saldo),
        restoSaldo: asNumber(c?.restoSaldo),
        porcentajeTop5: asNumber(c?.porcentajeTop5),
        porcentajeResto: asNumber(c?.porcentajeResto),
      },
    };
  } catch (error) {
    console.error('Error fetching dashboard cobranza:', error);
    throw error;
  }
};
