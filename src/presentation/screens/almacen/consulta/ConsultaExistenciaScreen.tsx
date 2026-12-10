import React, { useEffect, useRef, useState } from 'react';
import { MainLayout } from '../../../layouts/MainLayout';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon, Layout } from '@ui-kitten/components';
import { getCambioUbicacion, enviarMovimiento } from '../../../../actions/almacen/movimientosInternos/get-CambioUbicacion';
import { useQuery } from '@tanstack/react-query';
import { CambioUbicacion } from '../../../../domain/entities/almacen/movimientosInternos/cambioUbicacion';
import { useAuthStore } from '../../../store/modules/useModulesStore';
import { SelectAlmacen } from '../../../components/ui/SelectAlmacen';
import { SelectEmpresa } from '../../../components/ui/SelectEmpresa';
import { LoadingScreen } from '../../loading/LoadingScreen';
import { getConsultaExistencia } from '../../../../actions/almacen/consulta/get-ConsultaExistencia';
import { ConsultaExistencia } from '../../../../domain/entities/almacen/consulta/consultaExistencia';
import { getUbicacion } from '../../../../actions/almacen/movimientosInternos/get-Ubicaciones';
import CodeScanner from '../../../components/ui/CodeScanner';
import { SelectUbicacion } from '../../../components/ui/SelectUbicacion';
import { T } from '../../../theme/theme';

export const ConsultaExistenciaScreen = () => {

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(0);
  const [idPallet, setIdPallet] = useState('');
  const [idProducto, setIdProducto] = useState('');
  const [idUbicacion, setUbicacion] = useState('');
  const [consultaExistencia, setConsultaExistencia] = useState<ConsultaExistencia[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [empresa, setEmpresa] = useState('');
  const [editableEmpresa, setEditableEmpresa] = useState(true);
  const [empresaError, setEmpresaError] = useState(false);
  const [almacen, setAlmacen] = useState('');
  const [editableAlmacen, setEditableAlmacen] = useState(true);
  const [almacenError, setAlmacenError] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [isSearchByPallet, setIsSearchByPallet] = useState(true);

  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(true); // Controla si la cámara está activa
  const [ubicacionDropdownOpen, setUbicacionDropdownOpen] = useState(false);

  const { empresas, almacenes } = useAuthStore();

  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [page]);

  const handleEmpresaSelect = (value: string | null) => {
    console.log('Empresa seleccionada:', value);
    setEmpresa(value || '');
    if (value) setEmpresaError(false);
  };

  const handleAlmacenSelect = (value: string | null) => {
    console.log('Almacén seleccionado:', value);
    setAlmacen(value || '');
    if (value) setAlmacenError(false);
  };


  const validateUbicacion = async (_idEmpresa: string, idUbicacion: string) => {
    try {
      const ubicaciones = await getUbicacion(almacen, idUbicacion);
      const target = idUbicacion.trim().toUpperCase();

      // Es válida si al menos un item de la respuesta hace match exacto
      // (case-insensitive) con la ubicación buscada.
      return ubicaciones.some(
        it => String(it.ubiid || '').trim().toUpperCase() === target,
      );
    } catch (error) {
      console.error('Error validating ubicacion:', error);
      return false;
    }
  };

  const handleSearch = async (overrides?: {
    pallet?: string;
    ubicacion?: string;
  }) => {
    try {
      setIsLoading(true);


      // Validamos ambos a la vez para que se vean los dos en rojo si faltan.
      const faltaEmpresa = !empresa;
      const faltaAlmacen = !almacen;
      setEmpresaError(faltaEmpresa);
      setAlmacenError(faltaAlmacen);

      if (faltaEmpresa && faltaAlmacen) {
        Alert.alert('Info', 'Por favor, seleccione empresa y almacén.');
        return;
      }
      if (faltaEmpresa) {
        Alert.alert('Info', 'Por favor, seleccione una empresa.');
        return;
      }
      if (faltaAlmacen) {
        Alert.alert('Info', 'Por favor, seleccione un almacén.');
        return;
      }

      // Si viene texto del scanner (evento nativo) lo usamos directo,
      // porque setState es async y aún no se refleja en el state.
      const palletBuscar =
        typeof overrides?.pallet === 'string' ? overrides.pallet : idPallet;
      const ubicacionBuscar =
        typeof overrides?.ubicacion === 'string'
          ? overrides.ubicacion
          : idUbicacion;

      // Sincronizo el state visible con lo escaneado
      if (typeof overrides?.pallet === 'string' && overrides.pallet !== idPallet) {
        setIdPallet(overrides.pallet);
      }
      if (
        typeof overrides?.ubicacion === 'string' &&
        overrides.ubicacion !== idUbicacion
      ) {
        setUbicacion(overrides.ubicacion);
      }

      // Validación: según el modo activo, exigir el campo correspondiente
      if (isSearchByPallet) {
        if (!palletBuscar.trim()) {
          Alert.alert(
            'Campo requerido',
            'Por favor, ingresa un ID de Pallet para continuar con la búsqueda.',
          );
          return;
        }
      } else {
        if (!ubicacionBuscar.trim() && !idProducto.trim()) {
          Alert.alert(
            'Campos requeridos',
            'Por favor, ingresa una Ubicación o un ID de Producto para continuar con la búsqueda.',
          );
          return;
        }
      }

      // Validar la ubicación si se proporcionó
      if (ubicacionBuscar.trim()) {
        const isValidUbicacion = await validateUbicacion(empresa, ubicacionBuscar.trim());
        if (!isValidUbicacion) {
          Alert.alert('Error', 'La ubicación no existe, ingrese una nueva');
          return; // Detener si la ubicación no es válida
        }
      }

      // Llamada a la API para obtener datos de cambio de ubicación
      const data = await getConsultaExistencia(empresa, palletBuscar.trim(), ubicacionBuscar.trim(), idProducto.trim());

      // Si buscamos por pallet y no vino nada, mostramos alerta explícita
      if (isSearchByPallet && (!data || data.length === 0)) {
        setConsultaExistencia([]);
        setPage(0);
        Alert.alert(
          'ID Pallet no encontrado',
          `No existe información para el pallet "${palletBuscar.trim()}". Verifica el código e intenta de nuevo.`,
        );
        return;
      }

      // Formatear los datos para agregar campos adicionales que serán usados en la UI
      setConsultaExistencia(
        data.map((item) => ({
          ...item
        }))
      );
      setPage(0);
    } catch (error) {
      console.error("Error fetching cambio ubicaciones:", error); // Manejo de errores
      if (isSearchByPallet) {
        Alert.alert(
          'ID Pallet no encontrado',
          `No existe información para el pallet ingresado. Verifica el código e intenta de nuevo.`,
        );
      } else {
        Alert.alert('Error', 'No se pudo realizar la búsqueda.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const abrirCamara = () => {
    console.log(isSearchByPallet)
    resetScanner();
    setModalVisible(true); // Muestra el modal para ingresar la ubicación global
  };

  const handleCodeScanned = (code: string) => {

    setScannedCode(code); // Guardar el código escaneado
    setIsCameraActive(false); // Desactivar la cámara después del escaneo
    setModalVisible(false);

    isSearchByPallet ? setIdPallet(code) : setUbicacion(code);

    ;
    console.log(`Código escaneado: ${code}`);
  };

  const resetScanner = () => {
    setScannedCode(null); // Limpiar el código escaneado
    setIsCameraActive(true); // Reactivar la cámara
  };




  // Función para buscar datos basados en los inputs proporcionados
  // const handleSearch = async () => {
  //   try {
  //     setIsLoading(true);
  //     // Validación inicial: al menos un campo debe estar lleno
  //     if (!idPallet.trim() && !idProducto.trim() && !idUbicacion.trim()) {
  //       console.log("Por favor, ingresa un ID de pallet, producto o ubicación.");
  //       return;
  //     }

  //     // Validación redundante (aunque parece repetitiva)
  //     if (!idPallet.trim() && (!idProducto.trim() && !idUbicacion.trim())) {
  //       console.log("Por favor, ingresa un ID de pallet, o completa un producto o una ubicación.");
  //       return;
  //     }

  //     // Llamada a la API para obtener datos de cambio de ubicación
  //     const data = await getConsultaExistencia(empresa, idPallet.trim(), idUbicacion.trim(), idProducto.trim());

  //     // Formatear los datos para agregar campos adicionales que serán usados en la UI
  //     setConsultaExistencia(
  //       data.map((item) => ({
  //         ...item
  //       }))
  //     );
  //   } catch (error) {
  //     console.error("Error fetching cambio ubicaciones:", error); // Manejo de errores
  //   }
  //   finally {
  //     setIsLoading(false);
  //   }
  // };



  const totalPaginas = Math.max(1, Math.ceil(consultaExistencia.length / PAGE_SIZE));
  const primero = page * PAGE_SIZE + 1;
  const ultimo = Math.min((page + 1) * PAGE_SIZE, consultaExistencia.length);
  const hayMas = (page + 1) * PAGE_SIZE < consultaExistencia.length;

  return (
    <MainLayout title="Consulta Existencia" subTitle="Almacén">
      <Layout style={styles.screen}>
        <ScrollView
          ref={scrollRef}
          style={styles.screen}
          keyboardShouldPersistTaps="always"
          nestedScrollEnabled
          contentContainerStyle={styles.scroll}>
          {/* Escáner con cámara */}
          <Modal
            visible={modalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setModalVisible(false)}>
            <View style={styles.camFondo}>
              <View style={styles.camCaja}>
                <View style={styles.camVisor}>
                  {isCameraActive ? (
                    <CodeScanner
                      onCodeScanned={handleCodeScanned}
                      isCameraActive={isCameraActive}
                      style={styles.camScanner}
                    />
                  ) : (
                    <Text style={styles.camTexto}>
                      {scannedCode ? `Código escaneado: ${scannedCode}` : 'Cámara desactivada'}
                    </Text>
                  )}
                </View>
                <View style={styles.camPie}>
                  <Text style={styles.camAyuda}>
                    Apunta al código de {isSearchByPallet ? 'la tarima' : 'la ubicación'}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setModalVisible(false)}
                    style={({ pressed }) => [styles.btnSecundario, pressed && styles.presionado]}>
                    <Text style={styles.btnSecundarioTexto}>Cerrar</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          {/* Consulta: empresa, almacén y qué buscar */}
          <View style={styles.consulta}>
            <View style={styles.zEmpresa}>
              <Text style={styles.etiqueta}>EMPRESA</Text>
              <SelectEmpresa
                empresas={empresas}
                onSelect={handleEmpresaSelect}
                editableEmpresa={editableEmpresa}
                hasError={empresaError}
              />
            </View>

            <View style={styles.zAlmacen}>
              <Text style={styles.etiqueta}>ALMACÉN</Text>
              <SelectAlmacen
                almacenes={almacenes}
                onSelect={handleAlmacenSelect}
                editable={editableAlmacen}
                hasError={almacenError}
              />
            </View>

            <View>
              <Text style={styles.etiqueta}>BUSCAR POR</Text>
              <View style={styles.segmento} accessibilityRole="tablist">
                {[
                  { porPallet: true, label: 'ID Pallet', icon: 'archive-outline' },
                  { porPallet: false, label: 'Ubicación', icon: 'pin-outline' },
                ].map(op => {
                  const activo = isSearchByPallet === op.porPallet;
                  return (
                    <Pressable
                      key={op.label}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activo }}
                      onPress={() => {
                        setIsSearchByPallet(op.porPallet);
                        if (op.porPallet) {
                          setUbicacion('');
                        } else {
                          setIdPallet('');
                        }
                      }}
                      style={({ pressed }) => [
                        styles.segBtn,
                        activo && styles.segBtnActivo,
                        pressed && styles.presionado,
                      ]}>
                      <Icon
                        name={op.icon}
                        fill={activo ? T.accent : T.muted}
                        style={styles.iconoSm}
                      />
                      <Text style={[styles.segTexto, activo && styles.segTextoActivo]}>
                        {op.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <View style={[styles.buscador, !isSearchByPallet && styles.zUbicacion]}>
              {isSearchByPallet ? (
                <View style={styles.campo}>
                  <Icon name="archive-outline" fill={T.faint} style={styles.icono} />
                  <TextInput
                    style={styles.input}
                    placeholder="Escanea o escribe ID Pallet"
                    placeholderTextColor={T.faint}
                    value={idPallet}
                    onChangeText={setIdPallet}
                    onSubmitEditing={e => handleSearch({ pallet: e?.nativeEvent?.text ?? idPallet })}
                    returnKeyType="search"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    blurOnSubmit={false}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Escanear ID Pallet con la cámara"
                    onPress={abrirCamara}
                    hitSlop={6}
                    style={({ pressed }) => [styles.escanear, pressed && styles.presionado]}>
                    <Icon name="camera-outline" fill={T.accent} style={styles.icono} />
                  </Pressable>
                </View>
              ) : (
                <View style={styles.campoUbicacion}>
                  <View style={styles.flex1}>
                    <SelectUbicacion
                      almacen={almacen}
                      value={idUbicacion}
                      onChangeText={setUbicacion}
                      onSelect={ubiid => handleSearch({ ubicacion: ubiid })}
                      onSubmitEditing={text => handleSearch({ ubicacion: text ?? idUbicacion })}
                      placeholder="Ubicación (3 letras para buscar)"
                      inputStyle="search"
                    />
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Escanear ubicación con la cámara"
                    onPress={abrirCamara}
                    style={({ pressed }) => [styles.camSuelto, pressed && styles.presionado]}>
                    <Icon name="camera-outline" fill={T.accent} style={styles.icono} />
                  </Pressable>
                </View>
              )}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isLoading, disabled: isLoading }}
              disabled={isLoading}
              onPress={() => handleSearch()}
              style={({ pressed }) => [
                styles.buscar,
                pressed && styles.presionado,
                isLoading && styles.deshabilitado,
              ]}>
              <Icon name="search-outline" fill={T.onAccent} style={styles.icono} />
              <Text style={styles.buscarTexto} numberOfLines={1}>
                Buscar existencia
              </Text>
            </Pressable>
          </View>

          {isLoading ? (
            <LoadingScreen />
          ) : consultaExistencia.length > 0 ? (
            <>
              <Text style={styles.conteo}>
                <Text style={styles.conteoFuerte}>
                  {primero}–{ultimo}
                </Text>{' '}
                de {consultaExistencia.length} registros
              </Text>

              <View style={styles.lista}>
                {consultaExistencia
                  .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                  .map((item, localIndex) => (
                    <TarjetaExistencia key={page * PAGE_SIZE + localIndex} item={item} />
                  ))}
              </View>

              {totalPaginas > 1 && (
                <View style={styles.paginacion}>
                  <BotonPagina
                    icon="arrow-ios-back-outline"
                    label="Página anterior"
                    disabled={page <= 0}
                    onPress={() => setPage(page - 1)}
                  />
                  <Text style={styles.paginaTexto}>
                    Página <Text style={styles.paginaFuerte}>{page + 1}</Text> de {totalPaginas}
                  </Text>
                  <BotonPagina
                    icon="arrow-ios-forward-outline"
                    label="Página siguiente"
                    disabled={!hayMas}
                    onPress={() => setPage(page + 1)}
                  />
                </View>
              )}
            </>
          ) : (
            <View style={styles.vacio}>
              <Icon name="archive-outline" fill={T.faint} style={styles.vacioIcono} />
              <Text style={styles.vacioTitulo}>Sin resultados</Text>
              <Text style={styles.vacioTexto}>
                Elige empresa y almacén, y busca por ID Pallet o por ubicación.
              </Text>
            </View>
          )}
        </ScrollView>
      </Layout>
    </MainLayout>
  );
};

/* ---------------------------------------------------------------- Piezas */

const formatoFecha = (v: unknown) => {
  if (!v) return '';
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? String(v) : d.toLocaleDateString();
};

const TarjetaExistencia = ({ item }: { item: ConsultaExistencia }) => (
  <View style={styles.tarjeta}>
    {/* Encabezado: QUÉ tarima es y DÓNDE está */}
    <View style={styles.tHead}>
      <View style={styles.tHeadFila}>
        <View style={styles.flex1}>
          <Text style={styles.etiqueta}>ID PALLET</Text>
          <Text style={styles.pallet} numberOfLines={1} adjustsFontSizeToFit>
            {item.racid || '—'}
          </Text>
        </View>
        <View style={styles.alDerecha}>
          <Text style={styles.etiqueta}>ESTATUS</Text>
          <View style={styles.estatus}>
            <Text style={styles.estatusTexto} numberOfLines={1}>
              {item.racineid || 'Sin estatus'}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.ubicacion}>
        <Icon name="pin-outline" fill={T.accentInk} style={styles.iconoSm} />
        <Text style={styles.etiqueta}>UBICACIÓN</Text>
        <Text style={styles.ubicacionValor} numberOfLines={1}>
          {item.racubiid || '—'}
        </Text>
      </View>
    </View>

    {/* Producto */}
    <View style={styles.seccion}>
      <Text style={styles.etiqueta}>CLAVE</Text>
      <Text style={styles.clave} numberOfLines={1}>
        {item.prdclave || '—'}
      </Text>
      <Text style={[styles.etiqueta, styles.sep]}>DESCRIPCIÓN</Text>
      <Text style={styles.nombre} numberOfLines={2}>
        {item.prdnombre || '—'}
      </Text>
    </View>

    {/* Cantidades */}
    <View style={styles.cantidades}>
      <Cantidad label="DISPONIBLE" value={item.disponible} fondo={T.okSoft} color={T.ok} />
      <Cantidad label="RESERVADO" value={item.racreservado} fondo={T.warnSoft} color={T.warn} />
      <Cantidad label="REAL" value={item.racreal} fondo={T.accentSoft} color={T.accentInk} />
    </View>

    {/* Datos */}
    <View style={styles.datos}>
      <Dato label="UNIDAD" value={item.prdualid} />
      <Dato label="INNER" value={item.prdinner ? String(item.prdinner) : ''} />
      <Dato label="LOTE" value={item.raclote ?? ''} vacio="Sin lote" />
      <Dato label="CADUCIDAD" value={formatoFecha(item.racfeccaducidad)} vacio="Sin fecha" />
    </View>
  </View>
);

const Cantidad = ({
  label,
  value,
  fondo,
  color,
}: {
  label: string;
  value: number;
  fondo: string;
  color: string;
}) => (
  <View style={[styles.cantidad, { backgroundColor: fondo }]}>
    <Text style={styles.etiqueta}>{label}</Text>
    <Text style={[styles.cantidadValor, { color }]} numberOfLines={1} adjustsFontSizeToFit>
      {value ?? 0}
    </Text>
  </View>
);

const Dato = ({ label, value, vacio = '—' }: { label: string; value: string; vacio?: string }) => (
  <View style={styles.dato}>
    <Text style={styles.etiqueta}>{label}</Text>
    <Text style={[styles.datoValor, !value && styles.datoVacio]} numberOfLines={1}>
      {value || vacio}
    </Text>
  </View>
);

const BotonPagina = ({
  icon,
  label,
  disabled,
  onPress,
}: {
  icon: string;
  label: string;
  disabled: boolean;
  onPress: () => void;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [styles.pagBtn, pressed && styles.presionado, disabled && styles.deshabilitado]}>
    <Icon name={icon} fill={T.ink} style={styles.icono} />
  </Pressable>
);

/* Hallmark · pre-emit critique: P4 H5 E4 S5 R4 V4
 * Hallmark · redesign · screen: Consulta Existencia · genre: modern-minimal · theme: app (seylMovil light, tokens de theme.ts)
 * tone: utilitarian · structure: consulta etiquetada → conteo → tarjetas separadas (encabezado pallet/ubicación · producto · cantidades · datos) → paginación
 * states: default · pressed · disabled · loading · empty
 */
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: T.sunken },
  scroll: { padding: T.space.lg, paddingBottom: T.space.xl, gap: T.space.md },
  flex1: { flex: 1, minWidth: 0 },
  icono: { width: 20, height: 20 },
  iconoSm: { width: 16, height: 16 },
  presionado: { opacity: 0.75 },
  deshabilitado: { opacity: 0.4 },
  etiqueta: { fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: T.muted, marginBottom: 2 },
  sep: { marginTop: T.space.sm },

  /* Cámara */
  camFondo: {
    flex: 1,
    backgroundColor: T.scrim,
    justifyContent: 'center',
    paddingHorizontal: T.space.lg,
  },
  camCaja: { borderRadius: T.radius.lg, overflow: 'hidden', backgroundColor: T.surface },
  camVisor: { height: 220, backgroundColor: T.ink, alignItems: 'center', justifyContent: 'center' },
  camScanner: { width: '100%', height: '100%' },
  camTexto: { textAlign: 'center', color: T.onAccent, fontSize: 15 },
  camPie: { padding: T.space.lg, gap: T.space.md },
  camAyuda: { textAlign: 'center', fontSize: 13, color: T.muted },
  btnSecundario: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
  },
  btnSecundarioTexto: { fontSize: 15, fontWeight: '700', color: T.ink },

  /* Consulta */
  consulta: {
    gap: T.space.md,
    padding: T.space.md,
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.line,
    backgroundColor: T.surface,
    zIndex: 10,
  },
  zEmpresa: { zIndex: 4000 },
  zAlmacen: { zIndex: 3000 },
  zUbicacion: { zIndex: 50 },
  segmento: {
    flexDirection: 'row',
    padding: T.space.xs,
    gap: T.space.xs,
    borderRadius: T.radius.md,
    backgroundColor: T.tint,
  },
  segBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: T.space.xs,
    minHeight: 44,
    borderRadius: T.radius.sm,
  },
  segBtnActivo: { backgroundColor: T.surface, borderWidth: 1, borderColor: T.line },
  segTexto: { fontSize: 14, fontWeight: '600', color: T.muted },
  segTextoActivo: { color: T.accentInk, fontWeight: '700' },
  buscador: {},
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.space.sm,
    minHeight: 48,
    paddingLeft: T.space.md,
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  input: { flex: 1, minWidth: 0, fontFamily: T.mono, fontSize: 15, color: T.ink, paddingVertical: T.space.sm },
  escanear: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: T.space.md,
    borderLeftWidth: 1,
    borderLeftColor: T.line,
  },
  campoUbicacion: { flexDirection: 'row', alignItems: 'flex-start', gap: T.space.sm },
  camSuelto: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  buscar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: T.space.sm,
    minHeight: 52,
    borderRadius: T.radius.md,
    backgroundColor: T.accent,
  },
  buscarTexto: { fontSize: 15, fontWeight: '700', color: T.onAccent },

  /* Conteo */
  conteo: { fontSize: 13, color: T.muted, paddingHorizontal: T.space.xs },
  conteoFuerte: { fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] },

  /* Tarjeta */
  lista: { gap: T.space.md },
  tarjeta: {
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
    overflow: 'hidden',
    shadowColor: T.ink,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  tHead: {
    gap: T.space.sm,
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.lg,
    backgroundColor: T.accentSoft,
    borderBottomWidth: 1,
    borderBottomColor: T.line,
  },
  tHeadFila: { flexDirection: 'row', alignItems: 'flex-start', gap: T.space.md },
  alDerecha: { alignItems: 'flex-end', maxWidth: '45%' },
  pallet: { fontFamily: T.mono, fontSize: 22, fontWeight: '800', color: T.accentInk },
  estatus: {
    paddingHorizontal: T.space.sm,
    paddingVertical: 2,
    borderRadius: T.radius.pill,
    backgroundColor: T.surface,
    borderWidth: 1,
    borderColor: T.line,
  },
  estatusTexto: { fontSize: 12, fontWeight: '700', color: T.inkSoft },
  ubicacion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.space.xs,
    alignSelf: 'flex-start',
    paddingVertical: T.space.xs,
    paddingHorizontal: T.space.sm,
    borderRadius: T.radius.sm,
    backgroundColor: T.surface,
  },
  ubicacionValor: { fontFamily: T.mono, fontSize: 15, fontWeight: '700', color: T.ink, marginLeft: 2 },

  seccion: { paddingHorizontal: T.space.lg, paddingTop: T.space.md },
  clave: { fontFamily: T.mono, fontSize: 16, fontWeight: '700', color: T.ink },
  nombre: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: T.ink },

  cantidades: {
    flexDirection: 'row',
    gap: T.space.sm,
    paddingHorizontal: T.space.lg,
    paddingTop: T.space.md,
  },
  cantidad: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: T.space.sm,
    borderRadius: T.radius.md,
  },
  cantidadValor: { fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },

  datos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: T.space.md,
    marginTop: T.space.md,
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.lg,
    borderTopWidth: 1,
    borderTopColor: T.line,
  },
  dato: { width: '50%', paddingRight: T.space.sm },
  datoValor: { fontSize: 14, fontWeight: '600', color: T.ink },
  datoVacio: { color: T.faint, fontWeight: '500' },

  /* Paginación */
  paginacion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: T.space.xs,
  },
  pagBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  paginaTexto: { fontSize: 14, color: T.muted },
  paginaFuerte: { fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] },

  /* Vacío */
  vacio: { alignItems: 'center', gap: T.space.xs, paddingVertical: 48, paddingHorizontal: T.space.xl },
  vacioIcono: { width: 32, height: 32, marginBottom: T.space.sm },
  vacioTitulo: { fontSize: 16, fontWeight: '700', color: T.ink },
  vacioTexto: { fontSize: 13, color: T.muted, textAlign: 'center' },
});
