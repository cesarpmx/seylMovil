import { loginApi } from '../../config/api/loginApi';
import { Dashboard } from '../../domain/entities/dashboard';

interface Params {
  empresa: string | number;
  almacen: string;
  fechafin: string; // dd-MM-yyyy
  diasAtras: string | number;
}

// El backend manda "" en vez de [] cuando no hay datos.
const asArray = <T,>(v: unknown): T[] => (Array.isArray(v) ? v : []);
const asNumber = (v: unknown) => Number(v) || 0;

export const getDashboardVentas = async ({
  empresa,
  almacen,
  fechafin,
  diasAtras,
}: Params): Promise<Dashboard> => {
  // tipocom va fijo en "I" como en el web (CentralVenta); sin él el servicio
  // no regresa los datos correctos. Los filtros vacíos no se envían.
  const query = Object.entries({
    empresa,
    almacen,
    fechafin,
    diasatras: diasAtras,
    tipocom: 'I',
  })
    .map(([key, value]) => `${key}=${encodeURIComponent(String(value))}`)
    .join('&');
  const url = `/dashboards/ventas/?${query}`;

  try {
    const { data } = await loginApi.get<Dashboard>(url);

    // Normaliza arreglos para que la vista no truene si alguno viene vacío/null.
    return {
      periodo: data?.periodo ?? '',
      kpis: {
        ventasPeriodo: asNumber(data?.kpis?.ventasPeriodo),
        clientesActivos: asNumber(data?.kpis?.clientesActivos),
        forecastMes: asNumber(data?.kpis?.forecastMes),
        crecimientoYtd: asNumber(data?.kpis?.crecimientoYtd),
      },
      tendenciaVentas: asArray(data?.tendenciaVentas),
      topClientes: asArray(data?.topClientes),
      ventasPorLineaNegocio: asArray(data?.ventasPorLineaNegocio),
      ventasPorProductoServicio: asArray(data?.ventasPorProductoServicio),
    };
  } catch (error) {
    console.error('Error fetching dashboard ventas:', error);
    throw error;
  }
};
