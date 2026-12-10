import React, { useEffect, useRef, useState } from 'react';
import { MainLayout } from '../../../layouts/MainLayout';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Icon, Layout } from '@ui-kitten/components';
import { getCambioUbicacion, enviarMovimiento } from '../../../../actions/almacen/movimientosInternos/get-CambioUbicacion';
import { useQuery } from '@tanstack/react-query';
import { CambioUbicacion } from '../../../../domain/entities/almacen/movimientosInternos/cambioUbicacion';
import { enviarMovimientoEstatus, getCambioEstatus } from '../../../../actions/almacen/movimientosInternos/get-CambioEstatus';
import { CambioEstatus } from '../../../../domain/entities/almacen/movimientosInternos/cambioEstatus';
import { SelectEmpresa } from '../../../components/ui/SelectEmpresa';
import { SelectAlmacen } from '../../../components/ui/SelectAlmacen';
import { useAuthStore } from '../../../store/modules/useModulesStore';
import { LoadingScreen } from '../../loading/LoadingScreen';
import { getEstatusInventario } from '../../../../actions/almacen/movimientosInternos/get-Estatus';
import SimpleDropdown from '../../../components/ui/SelectEstatusInventario';
import CodeScanner from '../../../components/ui/CodeScanner';
import ModalCodeScanner from '../../../components/ui/ModalCodeScanner';
import { fixEncoding } from '../../../../helpers/fixEncoding';
import { SelectUbicacion } from '../../../components/ui/SelectUbicacion';
import { T } from '../../../theme/theme';

export const CambioEstatusScreen = () => {

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(0);
  const [idPallet, setIdPallet] = useState('');
  const [idProducto, setIdProducto] = useState('');
  const [idUbicacion, setUbicacion] = useState('');
  const [cambioEstatus, setCambioEstatus] = useState<CambioEstatus[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [ubicacionDestinoGlobal, setUbicacionDestinoGlobal] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [empresa, setEmpresa] = useState('');
  const [almacen, setAlmacen] = useState('');
  const [empresaError, setEmpresaError] = useState(false);
  const [almacenError, setAlmacenError] = useState(false);
  const { empresas, almacenes, usuid } = useAuthStore();

  const [estatusItems, setEstatusItems] = useState([]); // Estado para almacenar los datos del dropdown
  const [loading, setLoading] = useState(true); // Estado para manejar la carga
  const [selectedValue, setSelectedValue] = useState(null); // Estado para el valor seleccionado
  const [error, setError] = useState(null); // Estado para manejar errores
  const [editable, setEditable] = useState(true);
  const [editableEmpresa, setEditableEmpresa] = useState(true);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [isScannerVisible, setScannerVisible] = useState(false); // Controla si la cámara está activa
  const [modalVisibleCamera, setModalVisibleCamera] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);


  const inputRef = useRef(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ y: 0, animated: true });
  }, [page]);

  useEffect(() => {
    handleFocus();
  }, []);


  const handleFocus = () => {
    if (inputRef.current) {
      inputRef.current.focus(); // Enfocar el TextInput
    }
  };

  const handleEmpresaSelect = (value: string | null) => {
    console.log('Empresa seleccionada:', value);
    setEmpresa(value || '');
    if (value) setEmpresaError(false);
  };

  const handleAlmacenSelect = (value: string | null) => {
    console.log('Almacen seleccionado:', value);
    setAlmacen(value || '');
    if (value) setAlmacenError(false);
  };


  useEffect(() => {
    const fetchEstatusInventario = async () => {
      try {
        setLoading(true);
        const data = await getEstatusInventario(); // Llamada a la función API
        // Mapeo de datos al formato requerido por DropDownPicker
        const transformedItems = data.map((item) => ({
          label: item.ineid, // El texto visible
          value: item.ineid, // El valor interno
        }));
        setEstatusItems(transformedItems);
      } catch (err) {
        setError('Error al cargar datos');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchEstatusInventario();
  }, []);

  // Función para buscar datos basados en los inputs proporcionados
  const handleSearch = async (
    arg?: boolean | {pallet?: string; ubicacion?: string; producto?: string; silent?: boolean},
  ) => {
    const silent = typeof arg === 'boolean' ? arg : !!arg?.silent;
    const overrides = typeof arg === 'object' && arg !== null ? arg : undefined;

    try {
      setIsLoading(true);

      const faltaEmpresa = !empresa;
      const faltaAlmacen = !almacen;
      setEmpresaError(faltaEmpresa);
      setAlmacenError(faltaAlmacen);

      if (faltaEmpresa || faltaAlmacen) {
        if (!silent) {
          const msg =
            faltaEmpresa && faltaAlmacen
              ? 'Por favor, seleccione una empresa y un almacén.'
              : faltaEmpresa
              ? 'Por favor, seleccione una empresa.'
              : 'Por favor, seleccione un almacén.';
          Alert.alert('Info', msg);
        }
        return;
      }

      // Si viene texto de un scanner (nativeEvent), usarlo directo
      // porque setState es async y aún no está en el state.
      const palletBuscar =
        typeof overrides?.pallet === 'string' ? overrides.pallet : idPallet;
      const ubicacionBuscar =
        typeof overrides?.ubicacion === 'string' ? overrides.ubicacion : idUbicacion;
      const productoBuscar =
        typeof overrides?.producto === 'string' ? overrides.producto : idProducto;

      // Sincronizo state visible con lo escaneado
      if (typeof overrides?.pallet === 'string' && overrides.pallet !== idPallet) {
        setIdPallet(overrides.pallet);
      }
      if (typeof overrides?.ubicacion === 'string' && overrides.ubicacion !== idUbicacion) {
        setUbicacion(overrides.ubicacion);
      }
      if (typeof overrides?.producto === 'string' && overrides.producto !== idProducto) {
        setIdProducto(overrides.producto);
      }

      // Validación: según el modo activo, exigir el campo correspondiente
      if (isSearchByPallet) {
        if (!palletBuscar.trim()) {
          if (!silent)
            Alert.alert(
              'Campo requerido',
              'Por favor, ingresa un ID de Pallet para continuar con la búsqueda.',
            );
          return;
        }
      } else {
        if (!ubicacionBuscar.trim() && !productoBuscar.trim()) {
          if (!silent)
            Alert.alert(
              'Campos requeridos',
              'Por favor, ingresa una Ubicación o un ID de Producto para continuar con la búsqueda.',
            );
          return;
        }
      }


      // Llamada a la API para obtener datos de cambio de ubicación
      const data = await getCambioEstatus(empresa, almacen, palletBuscar.trim(), ubicacionBuscar.trim(), productoBuscar.trim());

      // Si buscamos por pallet y no vino nada, alerta explícita
      if (isSearchByPallet && (!data || data.length === 0)) {
        setCambioEstatus([]);
        setPage(0);
        if (!silent) {
          Alert.alert(
            'ID Pallet no encontrado',
            `No existe información para el pallet "${palletBuscar.trim()}". Verifica el código e intenta de nuevo.`,
          );
        }
        return;
      }

      // Si buscamos por producto y no vino nada, alerta explícita
      if (!isSearchByPallet && productoBuscar.trim() && (!data || data.length === 0)) {
        setCambioEstatus([]);
        setPage(0);
        if (!silent) {
          Alert.alert(
            'ID Producto no encontrado',
            `No existe información para el ID "${productoBuscar.trim()}". Verifica el código e intenta de nuevo.`,
          );
        }
        return;
      }

      // Formatear los datos para agregar campos adicionales que serán usados en la UI
      setCambioEstatus(
        data.map((item) => ({
          ...item,
          cantidadMover: '', // Campo para la cantidad a mover
          nuevoEstatus: '', // Campo para la nueva ubicación
          nuevoComentario: '', // Comentario que el usuario escriba en el input (separado del historial)
        }))
      );
      setPage(0);
    } catch (error) {
      console.error("Error fetching cambio ubicaciones:", error); // Manejo de errores
      if (!silent) {
        if (isSearchByPallet) {
          Alert.alert(
            'ID Pallet no encontrado',
            'No existe información para el pallet ingresado. Verifica el código e intenta de nuevo.',
          );
        } else {
          Alert.alert('Error', 'No se pudo realizar la búsqueda.');
        }
      }
    }
    finally {
      setIsLoading(false);
    }
  };

  // Función para manejar cambios en los inputs dinámicos
  const handleCantidadMoverChange = (index: number, value: string) => {
    const sanitized = value.replace(/[^0-9.]/g, '');
    const disponible = parseFloat(cambioEstatus[index]?.disponible ?? '0');
    const num = parseFloat(sanitized);

    if (!isNaN(num) && !isNaN(disponible) && num > disponible) {
      Alert.alert(
        'Cantidad no válida',
        `La cantidad a mover no puede ser mayor a la disponible (${disponible}).`,
      );
      handleInputChange(index, 'cantidadMover', '0');
      return;
    }
    handleInputChange(index, 'cantidadMover', sanitized);
  };

  const handleInputChange = (index: number, field: string, value: string) => {
    const updatedData = [...cambioEstatus];
    updatedData[index][field] = value; // Actualiza el campo especificado
    setCambioEstatus(updatedData); // Actualiza el estado con los datos modificados
  };

  // Función para realizar el intercambio de ubicación de un solo elemento
  const handleSwap = async (index: number) => {
    const item = cambioEstatus[index];
    const { cantidadMover, nuevoEstatus, disponible, racid, nuevoComentario } = item;
    console.log(item)


    // Validaciones antes de proceder con el intercambio
    if (!cantidadMover || !selectedValue) {
      Alert.alert('Info', 'Por favor, llena todos los campos.');
      return;
    }

    const cantidadNum = parseFloat(cantidadMover);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      Alert.alert('Info', 'La cantidad a mover debe ser mayor a 0.');
      return;
    }

    if (cantidadNum > parseFloat(disponible)) {
      Alert.alert('Info', 'La cantidad a mover no puede ser mayor a la disponible.');
      return;
    }

    // Solo se manda el comentario nuevo que el usuario escribió; el historial no se reenvía.
    const raccomsLimpio = (nuevoComentario ?? '').trim();

    // Construcción del objeto a enviar (mismo formato que el web para que Oracle aplique el movimiento)
    const movimiento = {
      ...item,
      nuevaCantidad: String(cantidadMover),
      nuevoEstatus: selectedValue,
      raccoms: raccomsLimpio,
      idUsuario: String(usuid),
    };

    console.log(movimiento)

    try {
      // Llamada a la API para enviar el movimiento
      const response = await enviarMovimientoEstatus(movimiento);

      // Alerta con el mensaje que devuelve el backend (ej. "Se creo un nuevo Id Pallet: 25")
      Alert.alert('Éxito', fixEncoding(response?.message) || 'Movimiento realizado con éxito', [
        {
          text: 'OK',
          onPress: async () => {
            setSelectedValue(null);
            await handleSearch(true); // refresca las cards en modo silencioso
          },
        },
      ]);

      console.log("Movimiento realizado con éxito:", response);
    } catch (error) {
      console.error("Error al realizar el movimiento:", error.message);
      console.log("No se pudo realizar el movimiento. Inténtalo de nuevo.");
    }
  };

  // Función para manejar la acción de mover todos los elementos
  const handleMoverTodo = () => {
    setModalVisible(true); // Muestra el modal para ingresar la ubicación global
  };

  // Función para mover todos los elementos a una ubicación destino global
  const moverTodos = async () => {
    if (!ubicacionDestinoGlobal.trim()) {
      console.log('Por favor, ingresa una ubicación destino válida.');
      return;
    }

    // Construcción de los movimientos basados en los datos actuales
    const movimientos = cambioEstatus.map((item) => ({
      racid: item.racid,
      cantidadMover: item.disponible, // Usa la cantidad disponible como cantidad a mover
      ubicacionDestino: ubicacionDestinoGlobal,
      idUsuario: usuid, // ID de usuario (modificar si es necesario)
    }));

    try {
      // Llamada a la API para enviar los movimientos
      const response = await enviarMovimiento(movimientos);
      console.log('Movimientos realizados con éxito:', response);
      Alert.alert('Éxito', 'Todos los movimientos se realizaron con éxito');
    } catch (error) {
      console.error('Error al realizar los movimientos:', error);
      Alert.alert('Error', 'No se pudieron realizar los movimientos.');
    }
  };

  const abrirCamara = (field: string) => {
    setScannerVisible(true);
    setActiveField(field);
    console.log(isSearchByPallet)
    resetScanner();
   // setModalVisibleCamera(true); // Muestra el modal para ingresar la ubicación global
  };

  const handleCodeScanned = (code: string) => {
    setScannedCode(code);
    setIsCameraActive(false);
    setModalVisibleCamera(false);

    if (isSearchByPallet) {
      setIdPallet(code);
      handleSearch({pallet: code});
    } else if (activeField === "idUbicacion") {
      setUbicacion(code);
      handleSearch({ubicacion: code});
    } else if (activeField === "idProducto") {
      setIdProducto(code);
      handleSearch({producto: code});
    } else {
      handleSearch();
    }
    console.log(`Código escaneado: ${code}`);
  };



  const resetScanner = () => {
    setScannedCode(null); // Limpiar el código escaneado
    setIsCameraActive(true); // Reactivar la cámara
  };

  const [isSearchByPallet, setIsSearchByPallet] = useState(true);

  const totalPaginas = Math.max(1, Math.ceil(cambioEstatus.length / PAGE_SIZE));
  const primero = page * PAGE_SIZE + 1;
  const ultimo = Math.min((page + 1) * PAGE_SIZE, cambioEstatus.length);
  const hayMas = (page + 1) * PAGE_SIZE < cambioEstatus.length;

  return (
    <MainLayout title="Cambio de Estatus" subTitle="Almacén">
      <Layout style={styles.screen}>
        <ScrollView
          ref={scrollRef}
          style={styles.screen}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.scroll}>
          <Modal
            visible={modalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setModalVisible(false)}>
            <View style={styles.modalFondo}>
              <View style={styles.modalCaja}>
                <Text style={styles.modalTitulo}>Ingresa la nueva ubicación</Text>
                <View style={styles.zModal}>
                  <SelectUbicacion
                    almacen={almacen}
                    value={ubicacionDestinoGlobal}
                    onChangeText={setUbicacionDestinoGlobal}
                    placeholder="Nueva ubicación (3 letras)"
                    inputStyle="form"
                  />
                </View>
                <View style={styles.modalBotones}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setModalVisible(false)}
                    style={({ pressed }) => [styles.btnSecundario, styles.flex1, pressed && styles.presionado]}>
                    <Text style={styles.btnSecundarioTexto}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    onPress={async () => {
                      await moverTodos();
                      setModalVisible(false);
                    }}
                    style={({ pressed }) => [styles.btnPrimario, styles.flex1, pressed && styles.presionado]}>
                    <Text style={styles.btnPrimarioTexto}>Confirmar</Text>
                  </Pressable>
                </View>
              </View>
            </View>
          </Modal>

          {isCameraActive && (
            <ModalCodeScanner
              onCodeScanned={handleCodeScanned}
              isCameraActive={isCameraActive}
              visible={isScannerVisible}
              onClose={() => setScannerVisible(false)}
            />
          )}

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
                editable={editable}
                hasError={almacenError}
              />
            </View>

            <View>
              <Text style={styles.etiqueta}>BUSCAR POR</Text>
              <View style={styles.segmento} accessibilityRole="tablist">
                {[
                  { porPallet: true, label: 'ID Pallet', icon: 'archive-outline' },
                  { porPallet: false, label: 'Ubicación + Producto', icon: 'pin-outline' },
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
                          setIdProducto('');
                        } else {
                          setIdPallet('');
                        }
                      }}
                      style={({ pressed }) => [
                        styles.segBtn,
                        activo && styles.segBtnActivo,
                        pressed && styles.presionado,
                      ]}>
                      <Icon name={op.icon} fill={activo ? T.accent : T.muted} style={styles.iconoSm} />
                      <Text style={[styles.segTexto, activo && styles.segTextoActivo]} numberOfLines={1}>
                        {op.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {isSearchByPallet ? (
              <View>
                <Text style={styles.etiqueta}>ID PALLET</Text>
                <CampoEscaneo
                  icon="archive-outline"
                  placeholder="Escanea o escribe ID Pallet"
                  value={idPallet}
                  onChangeText={setIdPallet}
                  onSubmit={text => handleSearch({ pallet: text ?? idPallet })}
                  onCamara={() => abrirCamara('idPallet')}
                />
              </View>
            ) : (
              <>
                <View style={styles.zUbicacion}>
                  <Text style={styles.etiqueta}>UBICACIÓN</Text>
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
                <View>
                  <Text style={styles.etiqueta}>ID PRODUCTO</Text>
                  <CampoEscaneo
                    icon="cube-outline"
                    placeholder="Escanea o escribe ID Producto"
                    value={idProducto}
                    onChangeText={setIdProducto}
                    onSubmit={text => handleSearch({ producto: text ?? idProducto })}
                    onCamara={() => abrirCamara('idProducto')}
                  />
                </View>
              </>
            )}

            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: isLoading, disabled: isLoading }}
              disabled={isLoading}
              onPress={() => handleSearch()}
              style={({ pressed }) => [styles.btnPrimario, pressed && styles.presionado, isLoading && styles.deshabilitado]}>
              <Icon name="search-outline" fill={T.onAccent} style={styles.icono} />
              <Text style={styles.btnPrimarioTexto} numberOfLines={1}>
                Buscar
              </Text>
            </Pressable>
          </View>

          {isLoading ? (
            <LoadingScreen />
          ) : cambioEstatus.length > 0 ? (
            <>
              <Text style={styles.conteo}>
                <Text style={styles.conteoFuerte}>
                  {primero}–{ultimo}
                </Text>{' '}
                de {cambioEstatus.length} registros
              </Text>

              <View style={styles.lista}>
                {cambioEstatus
                  .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                  .map((item, localIndex) => {
                    const index = page * PAGE_SIZE + localIndex;
                    const historialComentarios = (item.raccoms || '')
                      .replace(/^(\d{8}:\s?)+/, '')
                      .trim();
                    return (
                      // zIndex/elevation descendentes: el desplegable de estatus queda sobre la siguiente tarjeta
                      <View
                        key={item.racid}
                        style={[
                          styles.tarjeta,
                          { zIndex: PAGE_SIZE - localIndex, elevation: PAGE_SIZE - localIndex },
                        ]}>
                        {/* Encabezado: QUÉ tarima es */}
                        <View style={styles.tHead}>
                          <View style={styles.flex1}>
                            <Text style={styles.etiqueta}>ID PALLET</Text>
                            <Text style={styles.pallet} numberOfLines={1} adjustsFontSizeToFit>
                              {item.racid || '—'}
                            </Text>
                          </View>
                          <View style={styles.alDerecha}>
                            <Text style={styles.etiqueta}>ESTATUS ACTUAL</Text>
                            <View style={styles.estatus}>
                              <Text style={styles.estatusTexto} numberOfLines={1}>
                                {item.racineid || 'Sin estatus'}
                              </Text>
                            </View>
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

                        {/* Métricas: existencia (verde) e inner (azul) */}
                        <View style={styles.metricas}>
                          <View style={[styles.metrica, styles.metricaOk]}>
                            <Text style={styles.etiqueta}>EXISTENCIA</Text>
                            <Text style={[styles.metricaValor, styles.metricaValorOk]} numberOfLines={1} adjustsFontSizeToFit>
                              {item.disponible ?? 0}
                            </Text>
                          </View>
                          <View style={[styles.metrica, styles.metricaAzul]}>
                            <Text style={styles.etiqueta}>INNER</Text>
                            <Text style={[styles.metricaValor, styles.metricaValorAzul]} numberOfLines={1} adjustsFontSizeToFit>
                              {item.disponible ?? 0}
                            </Text>
                          </View>
                        </View>

                        {/* Datos */}
                        <View style={styles.datos}>
                          <Dato label="LOTE" value={item.raclote} vacio="Sin lote" />
                          <Dato label="CADUCIDAD" value={formatoFecha(item.racfeccaducidad)} vacio="Sin fecha" />
                          <View style={styles.datoAncho}>
                            <Text style={styles.etiqueta}>COMENTARIOS</Text>
                            <Text style={[styles.comentario, !historialComentarios && styles.datoVacio]}>
                              {historialComentarios || 'No se encontraron comentarios'}
                            </Text>
                          </View>
                        </View>

                        {/* Aplicar cambio */}
                        <View style={styles.accion}>
                          <View>
                            <Text style={styles.etiqueta}>CANTIDAD A CAMBIAR</Text>
                            <View style={styles.campoCantidad}>
                              <TextInput
                                style={styles.inputCantidad}
                                placeholder="0"
                                placeholderTextColor={T.faint}
                                keyboardType="numeric"
                                value={item.cantidadMover}
                                onChangeText={value => handleCantidadMoverChange(index, value)}
                              />
                              <Text style={styles.deDisponible}>de {item.disponible}</Text>
                            </View>
                          </View>

                          <View style={styles.zEstatus}>
                            <Text style={styles.etiqueta}>NUEVO ESTATUS</Text>
                            <SimpleDropdown
                              rawItems={estatusItems}
                              value={selectedValue}
                              initialValue={selectedValue}
                              onChangeValue={setSelectedValue}
                              placeholder="Selecciona un estatus"
                            />
                          </View>

                          <View>
                            <Text style={styles.etiqueta}>COMENTARIO</Text>
                            <TextInput
                              style={styles.inputTexto}
                              placeholder="Escribe un comentario..."
                              placeholderTextColor={T.faint}
                              value={item.nuevoComentario}
                              onChangeText={value => handleInputChange(index, 'nuevoComentario', value)}
                            />
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            onPress={() => handleSwap(index)}
                            style={({ pressed }) => [styles.btnPrimario, pressed && styles.presionado]}>
                            <Icon name="sync-outline" fill={T.onAccent} style={styles.icono} />
                            <Text style={styles.btnPrimarioTexto} numberOfLines={1}>
                              Cambiar estatus
                            </Text>
                          </Pressable>
                        </View>
                      </View>
                    );
                  })}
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
              <Icon name="sync-outline" fill={T.faint} style={styles.vacioIcono} />
              <Text style={styles.vacioTitulo}>Sin resultados</Text>
              <Text style={styles.vacioTexto}>
                Elige empresa y almacén, y busca por ID Pallet o por ubicación y producto.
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

const CampoEscaneo = ({
  icon,
  placeholder,
  value,
  onChangeText,
  onSubmit,
  onCamara,
}: {
  icon: string;
  placeholder: string;
  value: string;
  onChangeText: (t: string) => void;
  onSubmit: (text?: string) => void;
  onCamara: () => void;
}) => (
  <View style={styles.campo}>
    <Icon name={icon} fill={T.faint} style={styles.icono} />
    <TextInput
      style={styles.input}
      placeholder={placeholder}
      placeholderTextColor={T.faint}
      value={value}
      onChangeText={onChangeText}
      onSubmitEditing={e => onSubmit(e?.nativeEvent?.text)}
      returnKeyType="search"
      autoCapitalize="characters"
      autoCorrect={false}
      blurOnSubmit={false}
    />
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Escanear con la cámara"
      onPress={onCamara}
      hitSlop={6}
      style={({ pressed }) => [styles.escanear, pressed && styles.presionado]}>
      <Icon name="camera-outline" fill={T.accent} style={styles.icono} />
    </Pressable>
  </View>
);

const Dato = ({ label, value, vacio = '—' }: { label: string; value?: string | null; vacio?: string }) => (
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
 * Hallmark · redesign · screen: Cambio de Estatus · genre: modern-minimal · theme: app (seylMovil light, tokens de theme.ts)
 * tone: utilitarian · structure: consulta etiquetada → conteo → tarjetas (pallet/estatus · producto · existencia/inner · lote/caducidad/comentarios · bloque aplicar cambio) → paginación
 * states: default · pressed · disabled · loading · empty
 * Tarjetas sin overflow:hidden a propósito: el desplegable de estatus debe poder salir de la tarjeta.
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

  /* Botones */
  btnPrimario: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: T.space.sm,
    minHeight: 52,
    paddingHorizontal: T.space.lg,
    borderRadius: T.radius.md,
    backgroundColor: T.accent,
  },
  btnPrimarioTexto: { fontSize: 15, fontWeight: '700', color: T.onAccent },
  btnSecundario: {
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  btnSecundarioTexto: { fontSize: 15, fontWeight: '700', color: T.ink },

  /* Modal */
  modalFondo: { flex: 1, backgroundColor: T.scrim, justifyContent: 'center', padding: T.space.lg },
  modalCaja: { gap: T.space.md, padding: T.space.lg, borderRadius: T.radius.lg, backgroundColor: T.surface },
  modalTitulo: { fontSize: 18, fontWeight: '800', color: T.ink },
  modalBotones: { flexDirection: 'row', gap: T.space.sm },
  zModal: { zIndex: 10 },

  /* Consulta */
  consulta: {
    gap: T.space.md,
    padding: T.space.md,
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.line,
    backgroundColor: T.surface,
    zIndex: 200,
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
    paddingHorizontal: T.space.xs,
    borderRadius: T.radius.sm,
  },
  segBtnActivo: { backgroundColor: T.surface, borderWidth: 1, borderColor: T.line },
  segTexto: { flexShrink: 1, fontSize: 13, fontWeight: '600', color: T.muted },
  segTextoActivo: { color: T.accentInk, fontWeight: '700' },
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

  /* Resultados */
  conteo: { fontSize: 13, color: T.muted, paddingHorizontal: T.space.xs },
  conteoFuerte: { fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] },

  /* Tarjeta */
  lista: { gap: T.space.md },
  tarjeta: {
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  tHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: T.space.md,
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.lg,
    backgroundColor: T.accentSoft,
    borderTopLeftRadius: T.radius.lg - 1,
    borderTopRightRadius: T.radius.lg - 1,
    borderBottomWidth: 1,
    borderBottomColor: T.line,
  },
  alDerecha: { alignItems: 'flex-end', maxWidth: '50%' },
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

  seccion: { paddingHorizontal: T.space.lg, paddingTop: T.space.md },
  clave: { fontFamily: T.mono, fontSize: 16, fontWeight: '700', color: T.ink },
  nombre: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: T.ink },

  metricas: {
    flexDirection: 'row',
    gap: T.space.sm,
    paddingHorizontal: T.space.lg,
    paddingTop: T.space.md,
  },
  metrica: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.sm,
    borderRadius: T.radius.md,
  },
  metricaOk: { backgroundColor: T.okSoft },
  metricaAzul: { backgroundColor: T.accentSoft },
  metricaValor: { fontSize: 22, fontWeight: '800', marginTop: 2, fontVariant: ['tabular-nums'] },
  metricaValorOk: { color: T.ok },
  metricaValorAzul: { color: T.accentInk },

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
  datoAncho: { width: '100%' },
  datoValor: { fontSize: 14, fontWeight: '600', color: T.ink },
  datoVacio: { color: T.faint, fontWeight: '500' },
  comentario: { fontSize: 14, lineHeight: 20, color: T.inkSoft },

  /* Bloque aplicar cambio */
  accion: {
    gap: T.space.md,
    padding: T.space.lg,
    backgroundColor: T.sunken,
    borderTopWidth: 1,
    borderTopColor: T.line,
    borderBottomLeftRadius: T.radius.lg - 1,
    borderBottomRightRadius: T.radius.lg - 1,
  },
  campoCantidad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.space.sm,
    minHeight: 48,
    paddingHorizontal: T.space.md,
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
  },
  inputCantidad: {
    flex: 1,
    minWidth: 0,
    fontFamily: T.mono,
    fontSize: 18,
    fontWeight: '700',
    color: T.ink,
    paddingVertical: T.space.sm,
  },
  deDisponible: { fontSize: 13, color: T.muted, fontVariant: ['tabular-nums'] },
  inputTexto: {
    minHeight: 48,
    paddingHorizontal: T.space.md,
    paddingVertical: T.space.sm,
    borderRadius: T.radius.md,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
    fontSize: 15,
    color: T.ink,
  },
  zEstatus: { zIndex: 10 },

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
