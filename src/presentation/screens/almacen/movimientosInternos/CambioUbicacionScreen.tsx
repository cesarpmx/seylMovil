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
import { getUbicacion } from '../../../../actions/almacen/movimientosInternos/get-Ubicaciones';
import CodeScanner from '../../../components/ui/CodeScanner';
import ModalCodeScanner from '../../../components/ui/ModalCodeScanner';
import { fixEncoding } from '../../../../helpers/fixEncoding';
import { SelectUbicacion } from '../../../components/ui/SelectUbicacion';
import { T } from '../../../theme/theme';

export const CambioUbicacionScreen = () => {

  const PAGE_SIZE = 10;
  const [page, setPage] = useState(0);
  const [idPallet, setIdPallet] = useState('');
  const [idProducto, setIdProducto] = useState('');
  const [idUbicacion, setUbicacion] = useState('');
  const [cambioUbicaciones, setCambioUbicaciones] = useState<CambioUbicacion[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [ubicacionDestinoGlobal, setUbicacionDestinoGlobal] = useState('');
  const [ubicacionDestinoGlobalValid, setUbicacionDestinoGlobalValid] = useState(false);
  // Validez por item (índice → bool): destino escogido de la lista o validado por API
  const [destinoValidos, setDestinoValidos] = useState<Record<number, boolean>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [empresa, setEmpresa] = useState('');
  const [almacen, setAlmacen] = useState('');
  const [empresaError, setEmpresaError] = useState(false);
  const [almacenError, setAlmacenError] = useState(false);
  const [editable, setEditable] = useState(true);
  const [editableEmpresa, setEditableEmpresa] = useState(true);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [isCameraActive, setIsCameraActive] = useState(true); // Controla si la cámara está activa
  const [isScannerVisible, setScannerVisible] = useState(false);
  const [modalVisibleCamera, setModalVisibleCamera] = useState(false);
  const [activeField, setActiveField] = useState<string | null>(null);


  const { empresas, almacenes, usuid } = useAuthStore();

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
    console.log('Almacen seleccionado:', value);
    setAlmacen(value || '');
    if (value) setAlmacenError(false);
  };



  const validateUbicacion = async (_idEmpresa: string, idUbicacion: string) => {
    try {
      const ubicaciones = await getUbicacion(almacen, idUbicacion);
      const target = idUbicacion.trim().toUpperCase();

      // Válida si al menos un item hace match exacto (case-insensitive)
      // con la ubicación buscada.
      return ubicaciones.some(
        it => String(it.ubiid || '').trim().toUpperCase() === target,
      );
    } catch (error) {
      console.error('Error validating ubicacion:', error);
      return false;
    }
  };



  // Función para buscar datos basados en los inputs proporcionados
  const handleSearch = async (
    arg?: boolean | {pallet?: string; ubicacion?: string; producto?: string; silent?: boolean},
  ) => {
    const silent = typeof arg === 'boolean' ? arg : !!arg?.silent;
    const overrides =
      typeof arg === 'object' && arg !== null && !('silent' in arg && Object.keys(arg).length === 1)
        ? arg
        : typeof arg === 'object' && arg !== null
        ? arg
        : undefined;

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

      // Si viene texto de un scanner (nativeEvent), lo usamos directo,
      // porque setState es async y aún no está en el state.
      const palletBuscar =
        typeof overrides?.pallet === 'string' ? overrides.pallet : idPallet;
      const ubicacionBuscar =
        typeof overrides?.ubicacion === 'string' ? overrides.ubicacion : idUbicacion;
      const productoBuscar =
        typeof overrides?.producto === 'string' ? overrides.producto : idProducto;

      // Sincronizo el state visible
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


      if (ubicacionBuscar.trim()) {
        const isValidUbicacion = await validateUbicacion(empresa, ubicacionBuscar.trim());
        if (!isValidUbicacion) {
          if (!silent) Alert.alert('Error', 'La ubicación no existe, ingrese una nueva');
          return; // Detener si la ubicación no es válida
        }
      }

      // Llamada a la API para obtener datos de cambio de ubicación
      const data = await getCambioUbicacion(empresa, almacen, palletBuscar.trim(), ubicacionBuscar.trim(), productoBuscar.trim());

      // Si buscamos por pallet y no vino nada, alerta explícita
      if (isSearchByPallet && (!data || data.length === 0)) {
        setCambioUbicaciones([]);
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
        setCambioUbicaciones([]);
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
      setCambioUbicaciones(
        data.map((item) => ({
          ...item,
          cantidadMover: '', // Campo para la cantidad a mover
          ubicacionDestino: '', // Campo para la nueva ubicación
        }))
      );
      // Resetear validez de destinos (viene lista nueva)
      setDestinoValidos({});
      setUbicacionDestinoGlobal('');
      setUbicacionDestinoGlobalValid(false);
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
  const handleInputChange = (index: number, field: string, value: string) => {
    const updatedData = [...cambioUbicaciones];
    updatedData[index][field] = value; // Actualiza el campo especificado
    setCambioUbicaciones(updatedData); // Actualiza el estado con los datos modificados
  };

  const handleCantidadMoverChange = (index: number, value: string) => {
    // Solo dígitos y punto decimal
    const sanitized = value.replace(/[^0-9.]/g, '');
    const disponible = parseFloat(cambioUbicaciones[index]?.disponible ?? '0');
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

  // Función para realizar el intercambio de ubicación de un solo elemento
  const handleSwap = async (index: number) => {
    const item = cambioUbicaciones[index];
    const { cantidadMover, ubicacionDestino, disponible, racid } = item;

    // Validaciones antes de proceder con el intercambio
    if (!cantidadMover || !ubicacionDestino) {
      Alert.alert('Error', 'Por favor, llena todos los campos.');
      return;
    }

    const cantidadNum = parseFloat(cantidadMover);
    if (isNaN(cantidadNum) || cantidadNum <= 0) {
      Alert.alert('Error', 'La cantidad a mover debe ser mayor a 0.');
      return;
    }

    if (cantidadNum > parseFloat(disponible)) {
      Alert.alert('Error', 'La cantidad a mover no puede ser mayor a la disponible.');
      return;
    }

    if (ubicacionDestino.trim()) {
      const isValidUbicacion = await validateUbicacion(empresa, ubicacionDestino.trim());
      if (!isValidUbicacion) {
        Alert.alert('Error', 'La ubicación no existe, ingrese una nueva');
        return; // Detener si la ubicación no es válida
      }
    }

    // Construcción del objeto a enviar
    const movimiento = {
      racid,
      cantidadMover: parseFloat(cantidadMover),
      ubicacionDestino,
      idUsuario: usuid, // ID de usuario (cambiar si es necesario)
    };

    try {
      // Llamada a la API para enviar el movimiento
      const response = await enviarMovimiento(movimiento);

      // Alerta con el mensaje que devuelve el backend
      Alert.alert('Éxito', fixEncoding(response?.message) || 'Movimiento realizado con éxito', [
        {
          text: 'OK',
          onPress: async () => {
            await handleSearch(true); // Refresca los datos en modo silencioso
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
      Alert.alert('Error', 'Por favor, ingresa una ubicación destino válida.');
      return;
    }

    if (ubicacionDestinoGlobal.trim()) {
      const isValidUbicacion = await validateUbicacion(empresa, ubicacionDestinoGlobal.trim());
      if (!isValidUbicacion) {
        Alert.alert('Error', 'La ubicación no existe, ingrese una nueva');
        return; // Detener si la ubicación no es válida
      }
    }

    // Construcción de los movimientos basados en los datos actuales
    const movimientos = cambioUbicaciones.map((item) => ({
      racid: item.racid,
      cantidadMover: item.disponible, // Usa la cantidad disponible como cantidad a mover
      ubicacionDestino: ubicacionDestinoGlobal,
      idUsuario: usuid, // ID de usuario (modificar si es necesario)
    }));

    try {
      // Llamada a la API para enviar los movimientos
      const response = await enviarMovimiento(movimientos);
      console.log('Movimientos realizados con éxito:', response.data);
      Alert.alert('Éxito', fixEncoding(response?.data?.message ?? response?.message) || 'Movimiento(s) realizado(s) con éxito', [
        {
          text: 'OK',
          onPress: async () => {
            console.log('OK Pressed');
            await handleSearch(true); // Refresca los datos en modo silencioso
          },
        },
      ]);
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
    //setModalVisibleCamera(true); // Muestra el modal para ingresar la ubicación global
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

  const totalPaginas = Math.max(1, Math.ceil(cambioUbicaciones.length / PAGE_SIZE));
  const primero = page * PAGE_SIZE + 1;
  const ultimo = Math.min((page + 1) * PAGE_SIZE, cambioUbicaciones.length);
  const hayMas = (page + 1) * PAGE_SIZE < cambioUbicaciones.length;

  return (
    <MainLayout title="Cambio de Ubicación" subTitle="Almacén">
      <Layout style={styles.screen}>
        <ScrollView
          ref={scrollRef}
          style={styles.screen}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.scroll}>
          {isCameraActive && (
            <ModalCodeScanner
              onCodeScanned={handleCodeScanned}
              isCameraActive={isCameraActive}
              visible={isScannerVisible}
              onClose={() => setScannerVisible(false)}
            />
          )}

          {/* Mover todo: una sola ubicación destino para todos los resultados */}
          <Modal
            visible={modalVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setModalVisible(false)}>
            <View style={styles.modalFondo}>
              <View style={styles.modalCaja}>
                <Text style={styles.modalTitulo}>Mover todo</Text>
                <Text style={styles.modalTexto}>
                  Se moverá lo disponible de los{' '}
                  <Text style={styles.modalFuerte}>{cambioUbicaciones.length} registros</Text> a esta
                  ubicación.
                </Text>
                <View style={styles.zModal}>
                  <Text style={styles.etiqueta}>UBICACIÓN DESTINO</Text>
                  <SelectUbicacion
                    almacen={almacen}
                    value={ubicacionDestinoGlobal}
                    onChangeText={t => {
                      setUbicacionDestinoGlobal(t);
                      setUbicacionDestinoGlobalValid(false);
                    }}
                    onSelect={ubiid => {
                      setUbicacionDestinoGlobal(ubiid);
                      setUbicacionDestinoGlobalValid(true);
                    }}
                    onSubmitEditing={async text => {
                      const val = (text ?? ubicacionDestinoGlobal).trim();
                      if (!val) return;
                      setUbicacionDestinoGlobal(val);
                      const ok = await validateUbicacion(empresa, val);
                      setUbicacionDestinoGlobalValid(ok);
                      if (!ok) {
                        Alert.alert('Ubicación no encontrada', `La ubicación "${val}" no existe.`);
                      }
                    }}
                    placeholder="Nueva ubicación (3 letras)"
                    inputStyle="form"
                    hasValid={ubicacionDestinoGlobalValid}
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
          ) : cambioUbicaciones.length > 0 ? (
            <>
              <View style={styles.barraResultados}>
                <Text style={styles.conteo}>
                  <Text style={styles.conteoFuerte}>
                    {primero}–{ultimo}
                  </Text>{' '}
                  de {cambioUbicaciones.length} registros
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mover todos los registros a una ubicación"
                  onPress={handleMoverTodo}
                  style={({ pressed }) => [styles.moverTodo, pressed && styles.presionado]}>
                  <Icon name="swap-outline" fill={T.accentInk} style={styles.iconoSm} />
                  <Text style={styles.moverTodoTexto} numberOfLines={1}>
                    Mover todo
                  </Text>
                </Pressable>
              </View>

              <View style={styles.lista}>
                {cambioUbicaciones
                  .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
                  .map((item, localIndex) => {
                    const index = page * PAGE_SIZE + localIndex;
                    return (
                      // zIndex descendente: el desplegable de una tarjeta queda sobre la siguiente
                      <View key={index} style={[styles.tarjeta, { zIndex: 100 - localIndex }]}>
                        {/* Encabezado: QUÉ tarima es */}
                        <View style={styles.tHead}>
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

                        {/* Métricas: disponible (verde) y ubicación actual (azul) */}
                        <View style={styles.metricas}>
                          <View style={[styles.metrica, styles.metricaOk]}>
                            <Text style={styles.etiqueta}>DISPONIBLE</Text>
                            <Text style={[styles.metricaValor, styles.metricaValorOk]} numberOfLines={1} adjustsFontSizeToFit>
                              {item.disponible ?? 0}
                            </Text>
                          </View>
                          <View style={[styles.metrica, styles.metricaUbi]}>
                            <Text style={styles.etiqueta}>UBICACIÓN ACTUAL</Text>
                            <Text style={[styles.metricaValor, styles.metricaValorUbi]} numberOfLines={1} adjustsFontSizeToFit>
                              {item.racubiid || '—'}
                            </Text>
                          </View>
                        </View>

                        {/* Datos */}
                        <View style={styles.datos}>
                          <Dato label="LOTE" value={item.raclote} vacio="Sin lote" />
                          <Dato label="CADUCIDAD" value={formatoFecha(item.racfeccaducidad)} vacio="Sin fecha" />
                        </View>

                        {/* Mover */}
                        <View style={styles.mover}>
                          <View>
                            <Text style={styles.etiqueta}>CANTIDAD A MOVER</Text>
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

                          <View style={styles.zDestino}>
                            <Text style={styles.etiqueta}>NUEVA UBICACIÓN</Text>
                            <SelectUbicacion
                              almacen={almacen}
                              value={item.ubicacionDestino}
                              onChangeText={value => {
                                handleInputChange(index, 'ubicacionDestino', value);
                                setDestinoValidos(prev => ({ ...prev, [index]: false }));
                              }}
                              onSelect={ubiid => {
                                handleInputChange(index, 'ubicacionDestino', ubiid);
                                setDestinoValidos(prev => ({ ...prev, [index]: true }));
                              }}
                              onSubmitEditing={async text => {
                                const val = (text ?? item.ubicacionDestino ?? '').trim();
                                if (!val) return;
                                handleInputChange(index, 'ubicacionDestino', val);
                                const ok = await validateUbicacion(empresa, val);
                                setDestinoValidos(prev => ({ ...prev, [index]: ok }));
                                if (!ok) {
                                  Alert.alert('Ubicación no encontrada', `La ubicación "${val}" no existe.`);
                                }
                              }}
                              placeholder="Escribe 3 letras de la ubicación destino"
                              inputStyle="form"
                              hasValid={!!destinoValidos[index]}
                            />
                          </View>

                          <Pressable
                            accessibilityRole="button"
                            onPress={() => handleSwap(index)}
                            style={({ pressed }) => [styles.btnPrimario, pressed && styles.presionado]}>
                            <Icon name="swap-outline" fill={T.onAccent} style={styles.icono} />
                            <Text style={styles.btnPrimarioTexto} numberOfLines={1}>
                              Mover a ubicación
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
              <Icon name="pin-outline" fill={T.faint} style={styles.vacioIcono} />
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

const Dato = ({
  label,
  value,
  vacio = '—',
  mono,
  grande,
  tono,
}: {
  label: string;
  value?: string | null;
  vacio?: string;
  mono?: boolean;
  grande?: boolean;
  tono?: 'ok';
}) => (
  <View style={styles.dato}>
    <Text style={styles.etiqueta}>{label}</Text>
    <Text
      style={[
        styles.datoValor,
        grande && styles.datoGrande,
        mono && styles.datoMono,
        tono === 'ok' && styles.datoOk,
        !value && styles.datoVacio,
      ]}
      numberOfLines={1}
      adjustsFontSizeToFit={grande}>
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
 * Hallmark · redesign · screen: Cambio de Ubicación · genre: modern-minimal · theme: app (seylMovil light, tokens de theme.ts)
 * tone: utilitarian · structure: consulta etiquetada → conteo + "Mover todo" → tarjetas (pallet · producto · datos · bloque mover con ruta origen→destino) → paginación
 * states: default · pressed · disabled · loading · empty · destino validado (SelectUbicacion)
 * Tarjetas sin overflow/elevation a propósito: el desplegable de SelectUbicacion es absoluto y debe salir de la tarjeta.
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

  /* Modal mover todo */
  modalFondo: { flex: 1, backgroundColor: T.scrim, justifyContent: 'center', padding: T.space.lg },
  modalCaja: { gap: T.space.md, padding: T.space.lg, borderRadius: T.radius.lg, backgroundColor: T.surface },
  modalTitulo: { fontSize: 18, fontWeight: '800', color: T.ink },
  modalTexto: { fontSize: 14, lineHeight: 20, color: T.inkSoft },
  modalFuerte: { fontWeight: '700', color: T.ink },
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
  barraResultados: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: T.space.md,
    paddingLeft: T.space.xs,
  },
  conteo: { flexShrink: 1, fontSize: 13, color: T.muted },
  conteoFuerte: { fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums'] },
  moverTodo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.space.xs,
    minHeight: 40,
    paddingHorizontal: T.space.md,
    borderRadius: T.radius.pill,
    borderWidth: 1,
    borderColor: T.accent,
    backgroundColor: T.accentSoft,
  },
  moverTodoTexto: { fontSize: 13, fontWeight: '700', color: T.accentInk },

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
  metricaUbi: { backgroundColor: T.accentSoft },
  metricaValor: { fontSize: 22, fontWeight: '800', marginTop: 2 },
  metricaValorOk: { color: T.ok, fontVariant: ['tabular-nums'] },
  metricaValorUbi: { color: T.accentInk, fontFamily: T.mono },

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
  datoGrande: { fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  datoMono: { fontFamily: T.mono },
  datoOk: { color: T.ok },
  datoVacio: { color: T.faint, fontWeight: '500' },

  /* Bloque mover */
  mover: {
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
  zDestino: { zIndex: 10 },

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
