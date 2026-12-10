import React, { useState } from 'react';
import {
  ScrollView,
  Text,
  TextInput,
  Pressable,
  View,
  StyleSheet,
  Alert,
} from 'react-native';
import { MainLayout } from '../../layouts/MainLayout';
import { Icon, Layout } from '@ui-kitten/components';
import { MyIcon } from '../../components/ui/MyIcon';
import { useAuthStore } from '../../store/modules/useModulesStore';
import { SelectEmpresa } from '../../components/ui/SelectEmpresa';
import {
  getProductsByPage,
  getProductsImage,
  getServidor,
} from '../../../actions/products/get-products-by-page';
import { postProductoImagen } from '../../../actions/products/post-productoImagen';
import { launchCamera, launchImageLibrary, ImageLibraryOptions, CameraOptions } from 'react-native-image-picker';
import { LoadingScreen } from '../loading/LoadingScreen';
import { Products } from '../../../domain/entities/products';
import ProductDetailModal from './ProductDetailModal';
import { T } from '../../theme/theme';
// import QRCodeScanner from 'react-native-qrcode-scanner'; // no usado aquí; incompatible con new arch
// import { RNCamera } from 'react-native-camera'; // deprecada, crashea con RN 0.76 new arch
// import RNMail from "react-native-smtp-mail"; // temporalmente deshabilitado para simulador
// import SmtpMailer from "react-native-smtp-mail"; // temporalmente deshabilitado para simulador
const SmtpMailer: any = { sendMail: async () => { throw new Error('SMTP deshabilitado en simulador'); } };
import ModalCodeScanner from '../../components/ui/ModalCodeScanner';

export const ProductScreen = () => {
  const PAGE_SIZE = 20;
  const [descripcion, setDescripcion] = useState('');
  const [empresa, setEmpresa] = useState('');
  const [page, setPage] = useState<number>(0);
  const [products, setProducts] = useState<Products[]>([]);
  const [totalRecs, setTotalRecs] = useState<number>(0);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Products | null>(null);
  const [productImage, setProductImage] = useState<string>('');
  const [productImageId, setProductImageId] = useState<string>('');
  const [isImageLoading, setIsImageLoading] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [correoDestino, setCorreoDestino] = useState<string>('');

  const [isScannerVisible, setScannerVisible] = useState(false);
  const [scannedData, setScannedData] = useState('');
  const [isCameraActive, setIsCameraActive] = useState(true);
  const [scannedCode, setScannedCode] = useState<string | null>(null);

  const [editableEmpresa, setEditableEmpresa] = useState(true);
  const [empresaError, setEmpresaError] = useState(false);

  const { empresas, usuid, modules } = useAuthStore();

  // Busca recursivamente el umoacceso para un contexto dado.
  // Los submódulos vienen en `modulos` o `subModulos` según el nivel.
  const findAccesoByContexto = (
    tree: any[] | undefined,
    contexto: string,
  ): number => {
    if (!Array.isArray(tree)) return 0;
    for (const m of tree) {
      if (m?.modcontexto === contexto) return Number(m?.umoacceso) || 0;
      const hijos = [
        ...(Array.isArray(m?.modulos) ? m.modulos : []),
        ...(Array.isArray(m?.subModulos) ? m.subModulos : []),
      ];
      if (hijos.length > 0) {
        const encontrado = findAccesoByContexto(hijos, contexto);
        if (encontrado > 0) return encontrado;
      }
    }
    return 0;
  };

  // Nivel de acceso al módulo de central de productos → aplica a la imagen.
  // Reglas del backend: acceso ≥ 2 puede INSERT, acceso ≥ 3 puede UPDATE.
  const imagenAcceso = findAccesoByContexto(modules, '/almacen/productos/central/');
  const canInsertImage = imagenAcceso >= 2;
  const canUpdateImage = imagenAcceso >= 3;

  const loadProductsByEmpresa = async (
    empresaValue: string,
    descripcionValue: string = '',
    pageValue: number = 0,
  ) => {
    try {
      setIsLoading(true);
      const result = await getProductsByPage(pageValue, descripcionValue, empresaValue, PAGE_SIZE);
      setProducts(result.products);
      setPage(pageValue);

      const knownTotal = pageValue === 0 ? result.totalrecs : totalRecs;
      const effectiveTotal = Math.max(
        knownTotal,
        pageValue * PAGE_SIZE + result.products.length,
      );
      if (pageValue === 0) {
        setTotalRecs(result.totalrecs);
      } else if (effectiveTotal > totalRecs) {
        setTotalRecs(effectiveTotal);
      }

      const computedHasMore =
        effectiveTotal > 0
          ? (pageValue + 1) * PAGE_SIZE < effectiveTotal
          : result.hasMore;
      setHasMore(computedHasMore);
    } catch (error: any) {
      console.error('Error fetching productos:', error?.response?.status, error?.response?.data, error?.message);
      setProducts([]);
      if (pageValue === 0) {
        setTotalRecs(0);
      }
      setHasMore(false);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEmpresaSelect = (value: string | null) => {
    console.log('Empresa seleccionada:', value);
    const nuevaEmpresa = value || '';
    setEmpresa(nuevaEmpresa);
    setDescripcion('');
    if (nuevaEmpresa) {
      setEmpresaError(false);
      loadProductsByEmpresa(nuevaEmpresa, '', 0);
    } else {
      setProducts([]);
      setTotalRecs(0);
      setHasMore(false);
      setPage(0);
    }
  };

  const handleSearch = async (overrideText?: string) => {
    if (!empresa) {
      setEmpresaError(true);
      Alert.alert('Info', 'Por favor, seleccione una empresa.');
      return;
    }
    setEmpresaError(false);
    // Si viene texto del evento (scanner handheld) lo usamos directo,
    // ya que setDescripcion es async y aún no está en el state.
    const textoBusqueda =
      typeof overrideText === 'string' ? overrideText : descripcion;
    if (typeof overrideText === 'string' && overrideText !== descripcion) {
      setDescripcion(overrideText);
    }
    await loadProductsByEmpresa(empresa, textoBusqueda, 0);
  };

  const handleNextPage = async () => {
    if (!empresa || !hasMore || isLoading) return;
    await loadProductsByEmpresa(empresa, descripcion, page + 1);
  };

  const handlePrevPage = async () => {
    if (!empresa || page <= 0 || isLoading) return;
    await loadProductsByEmpresa(empresa, descripcion, page - 1);
  };

  const totalPages = totalRecs > 0 ? Math.ceil(totalRecs / PAGE_SIZE) : 0;

  const handleProductPress = async (product: Products) => {
    setSelectedProduct(product);
    setModalVisible(true);

    setProductImage('');
    setProductImageId('');
    setIsImageLoading(true);

    const clave = product.prdid;

    try {
      const data = await getProductsImage(clave);

      if (data && data.length > 0 && data[0].pimimagen) {
        setProductImage(data[0].pimimagen);
        if (data[0].pimid !== undefined && data[0].pimid !== null) {
          setProductImageId(String(data[0].pimid));
        }
      }
    } catch (error) {
      console.error('Error fetching no se pudo cargar la Imagen:', error);
    } finally {
      setIsImageLoading(false);
    }
  };

  const abrirCamara = () => {
    //  console.log(isSearchByPallet)
    resetScanner();
    setScannerVisible(true); // Muestra el modal para ingresar la ubicación global
  };

  // Sube la imagen al backend con el mismo shape que el front web:
  // POST /archivos/productos/?clave={clave}  body: { pimprdid, pimimagen }
  const subirImagenProducto = async (base64WithPrefix: string) => {
    if (!selectedProduct) return;
    try {
      setIsUploadingImage(true);
      const resp = await postProductoImagen(selectedProduct.prdid, {
        pimprdid: String(selectedProduct.prdid),
        pimimagen: base64WithPrefix,
        // Si ya existía una imagen previa, mandamos su pimid para que el
        // backend ACTUALICE en vez de insertar un registro nuevo.
        ...(productImageId ? { pimid: productImageId } : {}),
        // Usuario en sesión → el backend valida permisos sobre el contexto.
        idUsuario: String(usuid ?? ''),
      });
      console.log('[subirImagenProducto] respuesta backend:', JSON.stringify(resp));
      const ok = resp?.success === true || String(resp?.success) === 'true';
      if (ok) {
        setProductImage(base64WithPrefix);
        Alert.alert('Éxito', resp?.message || 'Imagen subida correctamente.');
      } else {
        // Casos 210/211/212 → llegan como respuesta "exitosa" HTTP pero con success:false.
        Alert.alert('Sin permisos', resp?.message || 'No se pudo subir la imagen.');
      }
    } catch (e: any) {
      console.error('[subirImagenProducto] error:', e?.message);
      // Si el backend respondió con JSON (400/401/403/409/500), mostramos su mensaje real.
      const backendMsg = e?.response?.data?.message;
      Alert.alert('Error', backendMsg || 'Ocurrió un error al subir la imagen.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handlePickFromCamera = async () => {
    const options: CameraOptions = {
      mediaType: 'photo',
      includeBase64: true,
      maxWidth: 750,
      maxHeight: 550,
      quality: 0.9,
      saveToPhotos: false,
      cameraType: 'back',
    };
    const result = await launchCamera(options);
    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert('Cámara', result.errorMessage || 'No se pudo abrir la cámara.');
      return;
    }
    const photo = result.assets?.[0];
    if (!photo?.base64) return;
    const mime = photo.type || 'image/jpeg';
    await subirImagenProducto(`data:${mime};base64,${photo.base64}`);
  };

  const handlePickFromGallery = async () => {
    const options: ImageLibraryOptions = {
      mediaType: 'photo',
      includeBase64: true,
      maxWidth: 750,
      maxHeight: 550,
      quality: 0.9,
      selectionLimit: 1,
    };
    const result = await launchImageLibrary(options);
    if (result.didCancel) return;
    if (result.errorCode) {
      Alert.alert('Galería', result.errorMessage || 'No se pudo abrir la galería.');
      return;
    }
    const photo = result.assets?.[0];
    if (!photo?.base64) return;
    const mime = photo.type || 'image/jpeg';
    await subirImagenProducto(`data:${mime};base64,${photo.base64}`);
  };


  const resetScanner = () => {
    setScannedCode(null); // Limpiar el código escaneado
    setIsCameraActive(true); // Reactivar la cámara
  };



  // const handleServidorPress111111 = async () => {
  //   try {
  //     const mailOptions: MailOptions = {
  //       mailhost: "mail.concir.mx",
  //       port: "587",
  //       ssl: false, // Cambiar a true si el servidor usa SSL
  //       username: "raymundo.silva@concir.mx",
  //       password: "B#S1D&XwILj}",
  //       from: "raymundo.silva@concir.mx",
  //       recipients: "destinatario@ejemplo.com",
  //       subject: "Correo de prueba",
  //       htmlBody: "<h1>Este es un correo enviado desde React Native.</h1>",
  //     };

  //     const response = await RNMail.sendMail(mailOptions);

  //     console.log("Correo enviado:", response);
  //     Alert.alert("Éxito", "Correo enviado correctamente");
  //   } catch (error) {
  //     console.error("Error enviando correo:", error);
  //     Alert.alert("Error", "No se pudo enviar el correo.");
  //   }
  // };

  // const handleServidorPress = async () => {

  //   try {
  //     console.log('RNSmtpMailer:', SmtpMailer);  // Agrega este log para verificar si el objeto está disponible

  //     const response = await SmtpMailer.sendMail({
  //       mailhost: "mail.concir.mx",
  //       port: "465",
  //       username: "raymundo.silva@concir.mx",
  //       password: "B#S1D&XwILj}",
  //       fromEmail: "raymundo.silva@concir.mx",
  //       recipients: "aziel.balbuena@concir.mx",
  //       subject: "Correo de prueba",
  //       htmlBody: "<h1>Este es un correo enviado desde React Native.</h1>",
  //     });

  //     console.log("Correo enviado:", response);
  //     Alert.alert("Éxito", "Correo enviado correctamente.");
  //   } catch (error: any) {
  //     console.error("Error enviando correo:", error || error);
  //     Alert.alert("Error", "No se pudo enviar el correo.");
  //   }
  // };


  const handleServidorPress = async () => {
    const clave = empresa; // Asumiendo que empresa está definido en tu estado o props

    console.log('Empresa seleccionada:', empresa);


       if (!clave) {
            Alert.alert('Info', 'Por favor, seleccione una empresa.');
            return;
          }

    try {
      // Realizamos la petición para obtener los datos del servidor
      const serverData = await getServidor(clave);

      if (!serverData || serverData.length === 0) {
        throw new Error('No se encontraron datos del servidor.');
      }

      const server = serverData[0]; // Usamos el primer registro del array



      console.log(server.ecouser + server.ecopassword + correoDestino + server.ecohost)

      // Enviamos el correo
      const response = await SmtpMailer.sendMail({
        mailhost: server.ecohost, // Host del servidor
        port: server.ecoport.toString(), // Puerto SMTP
        // ssl: server.ecossl === 'S', // Convertir "S" o "N" en booleano
        username: server.ecouser, // Usuario del servidor
        password: server.ecopassword, // Contraseña del servidor
        fromEmail: server.ecouser,
        recipients: correoDestino,
        subject: "Correo de prueba",
        htmlBody: "<h1>Este es un correo enviado desde CIA WMS.</h1>",

      });

      // Notificamos el éxito
      Alert.alert('Éxito', 'Correo enviado correctamente');
      console.log('Correo enviado con éxito.');
    } catch (error: any) {
      // Mostramos cualquier error en una alerta
      console.error('Error al enviar el correo:', error.message);
      Alert.alert('Error', `No se pudo enviar el correo: ${error.message}`);
    }
  };




  const handleCodeScanned = (code: string) => {

    setScannedCode(code); // Guardar el código escaneado
    setIsCameraActive(false); // Desactivar la cámara después del escaneo
    setModalVisible(false);

    setDescripcion(code);

    // isSearchByPallet ? setIdPallet(code) : setUbicacion(code);


    console.log(`Código escaneado: ${code}`);
  };

  const primero = page * PAGE_SIZE + 1;
  const ultimo = page * PAGE_SIZE + products.length;

  return (
    <MainLayout title="Central de Productos" subTitle="Almacén">
      {isCameraActive && isScannerVisible && (
        <ModalCodeScanner
          onCodeScanned={handleCodeScanned}
          isCameraActive={isCameraActive}
          visible={isScannerVisible}
          onClose={() => setScannerVisible(false)}
        />
      )}

      <Layout style={styles.screen}>
        <ScrollView
          style={styles.screen}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled">
          {/* Consulta: empresa + clave/descripción en un solo bloque */}
          <View style={styles.consulta}>
            <SelectEmpresa
              empresas={empresas}
              onSelect={handleEmpresaSelect}
              editableEmpresa={editableEmpresa}
              hasError={empresaError}
            />

            <View style={styles.buscador}>
              <View style={styles.campo}>
                <MyIcon name="search-outline" size={18} />
                <TextInput
                  style={styles.input}
                  placeholder="Clave o descripción"
                  placeholderTextColor={T.faint}
                  value={descripcion}
                  onChangeText={setDescripcion}
                  onSubmitEditing={e => handleSearch(e?.nativeEvent?.text ?? descripcion)}
                  returnKeyType="search"
                  autoCorrect={false}
                  blurOnSubmit={false}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Escanear código con la cámara"
                  onPress={abrirCamara}
                  hitSlop={6}
                  style={({pressed}) => [styles.escanear, pressed && styles.presionado]}>
                  <Icon name="camera-outline" fill={T.accent} style={styles.icono} />
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Buscar productos"
                accessibilityState={{busy: isLoading, disabled: isLoading}}
                disabled={isLoading}
                onPress={() => handleSearch()}
                style={({pressed}) => [
                  styles.buscar,
                  pressed && styles.presionado,
                  isLoading && styles.deshabilitado,
                ]}>
                <Text style={styles.buscarTexto} numberOfLines={1}>
                  Buscar
                </Text>
              </Pressable>
            </View>
          </View>

          {isLoading ? (
            <LoadingScreen />
          ) : products.length > 0 ? (
            <>
              <View style={styles.conteo}>
                <Text style={styles.conteoTexto}>
                  <Text style={styles.conteoFuerte}>
                    {primero}–{ultimo}
                  </Text>{' '}
                  de {totalRecs} productos
                </Text>
                {descripcion.trim() ? (
                  <Text style={styles.conteoFiltro} numberOfLines={1}>
                    “{descripcion.trim()}”
                  </Text>
                ) : null}
              </View>

              {/* Una tarjeta por producto, separadas para distinguirlas de un vistazo */}
              <View style={styles.lista}>
                {products.map(product => (
                  <FilaProducto
                    key={product.prdid}
                    product={product}
                    onPress={handleProductPress}
                  />
                ))}
              </View>

              {(page > 0 || hasMore) && (
                <View style={styles.paginacion}>
                  <BotonPagina
                    icon="arrow-ios-back-outline"
                    label="Página anterior"
                    disabled={page <= 0 || isLoading}
                    onPress={handlePrevPage}
                  />
                  <Text style={styles.paginaTexto}>
                    Página <Text style={styles.paginaFuerte}>{page + 1}</Text>
                    {totalPages > 0 ? ` de ${totalPages}` : ''}
                  </Text>
                  <BotonPagina
                    icon="arrow-ios-forward-outline"
                    label="Página siguiente"
                    disabled={!hasMore || isLoading}
                    onPress={handleNextPage}
                  />
                </View>
              )}
            </>
          ) : (
            <View style={styles.vacio}>
              <Icon
                name={empresa ? 'search-outline' : 'briefcase-outline'}
                fill={T.faint}
                style={styles.vacioIcono}
              />
              <Text style={styles.vacioTitulo}>
                {empresa ? 'Sin resultados' : 'Elige una empresa'}
              </Text>
              <Text style={styles.vacioTexto}>
                {empresa
                  ? 'Prueba con otra clave o parte de la descripción.'
                  : 'Selecciona la empresa para ver su catálogo de productos.'}
              </Text>
            </View>
          )}
        </ScrollView>
      </Layout>

      <ProductDetailModal
        visible={modalVisible}
        product={selectedProduct}
        productImage={productImage}
        isImageLoading={isImageLoading}
        isUploading={isUploadingImage}
        canInsertImage={canInsertImage}
        canUpdateImage={canUpdateImage}
        onPickImageCamera={handlePickFromCamera}
        onPickImageGallery={handlePickFromGallery}
        onClose={() => setModalVisible(false)}
      />
    </MainLayout>
  );
};

/* ---------------------------------------------------------------- Piezas */

// Estatus del catálogo: A = activo, I = inactivo; cualquier otro valor se muestra tal cual.
const estatusProducto = (st?: string) => {
  const v = (st ?? '').trim().toUpperCase();
  if (v === 'A') return {texto: 'Activo', activo: true};
  if (v === 'I') return {texto: 'Inactivo', activo: false};
  return v ? {texto: v, activo: true} : null;
};

const FilaProducto = ({
  product,
  onPress,
}: {
  product: Products;
  onPress: (p: Products) => void;
}) => {
  const estatus = estatusProducto(product.prdestatus);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver detalle de ${product.prdclave}, ${product.prdnombre}`}
      onPress={() => onPress(product)}
      style={({pressed}) => [styles.tarjeta, pressed && styles.tarjetaPresionada]}>
      {/* Encabezado: QUÉ producto es (clave + descripción) sobre fondo propio */}
      <View style={styles.tHead}>
        <View style={styles.tHeadTexto}>
          <Text style={styles.etiqueta}>CLAVE</Text>
          <Text style={styles.clave} numberOfLines={1} adjustsFontSizeToFit>
            {product.prdclave}
          </Text>
          <Text style={[styles.etiqueta, styles.etiquetaSep]}>DESCRIPCIÓN</Text>
          <Text style={styles.nombre} numberOfLines={2}>
            {product.prdnombre}
          </Text>
        </View>
        <View style={styles.verDetalle}>
          <Icon name="chevron-right-outline" fill={T.accent} style={styles.icono} />
        </View>
      </View>

      {/* Datos: cada uno con su etiqueta, el operador lee QUÉ es antes del valor */}
      <View style={styles.datos}>
        <Dato label="LÍNEA" value={product.plinombre || product.prdlinid} />
        <Dato label="UNIDAD" value={product.ualnombre || product.prdualid} />
        <Dato label="INNER" value={product.prdinner ? String(product.prdinner) : ''} mono />
        <Dato
          label="ESTATUS"
          value={estatus?.texto ?? ''}
          tono={estatus ? (estatus.activo ? 'ok' : 'muted') : undefined}
        />
      </View>
    </Pressable>
  );
};

const Dato = ({
  label,
  value,
  mono,
  tono,
}: {
  label: string;
  value: string;
  mono?: boolean;
  tono?: 'ok' | 'muted';
}) => (
  <View style={styles.dato}>
    <Text style={styles.etiqueta}>{label}</Text>
    <Text
      style={[
        styles.datoValor,
        mono && styles.datoMono,
        tono === 'ok' && styles.datoOk,
        tono === 'muted' && styles.datoMuted,
      ]}
      numberOfLines={1}>
      {value || '—'}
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
    accessibilityState={{disabled}}
    disabled={disabled}
    onPress={onPress}
    style={({pressed}) => [styles.pagBtn, pressed && styles.presionado, disabled && styles.deshabilitado]}>
    <Icon name={icon} fill={T.ink} style={styles.icono} />
  </Pressable>
);

/* Hallmark · pre-emit critique: P4 H5 E4 S4 R5 V4
 * Hallmark · redesign · screen: Central de Productos · genre: modern-minimal · theme: app (seylMovil light, tokens de theme.ts)
 * tone: utilitarian · structure: consulta compacta → conteo → lista-catálogo de una superficie → paginación de íconos
 * states: default · pressed · disabled · loading · empty (sin empresa / sin resultados)
 */
const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: T.sunken},
  scroll: {padding: T.space.lg, paddingBottom: T.space.xl, gap: T.space.md},

  /* Consulta */
  consulta: {
    gap: T.space.md,
    padding: T.space.md,
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.line,
    backgroundColor: T.surface,
  },
  buscador: {flexDirection: 'row', alignItems: 'stretch', gap: T.space.sm},
  campo: {
    flex: 1,
    minWidth: 0,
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
  input: {flex: 1, minWidth: 0, fontSize: 15, color: T.ink, paddingVertical: T.space.sm},
  escanear: {
    alignSelf: 'stretch',
    justifyContent: 'center',
    paddingHorizontal: T.space.md,
    borderLeftWidth: 1,
    borderLeftColor: T.line,
  },
  buscar: {
    minHeight: 48,
    paddingHorizontal: T.space.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: T.radius.md,
    backgroundColor: T.accent,
  },
  buscarTexto: {fontSize: 15, fontWeight: '700', color: T.onAccent},
  icono: {width: 20, height: 20},
  presionado: {opacity: 0.75},
  deshabilitado: {opacity: 0.4},

  /* Conteo */
  conteo: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: T.space.md,
    paddingHorizontal: T.space.xs,
  },
  conteoTexto: {fontSize: 13, color: T.muted},
  conteoFuerte: {fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums']},
  conteoFiltro: {flexShrink: 1, fontSize: 13, color: T.inkSoft},

  /* Lista */
  lista: {gap: T.space.md},
  tarjeta: {
    borderRadius: T.radius.lg,
    borderWidth: 1,
    borderColor: T.lineStrong,
    backgroundColor: T.surface,
    overflow: 'hidden',
    shadowColor: T.ink,
    shadowOffset: {width: 0, height: 2},
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  tarjetaPresionada: {opacity: 0.85},
  tHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: T.space.md,
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.lg,
    backgroundColor: T.accentSoft,
    borderBottomWidth: 1,
    borderBottomColor: T.line,
  },
  tHeadTexto: {flex: 1, minWidth: 0},
  verDetalle: {
    width: 36,
    height: 36,
    borderRadius: T.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: T.surface,
  },
  etiqueta: {fontSize: 10, fontWeight: '700', letterSpacing: 0.8, color: T.muted},
  etiquetaSep: {marginTop: T.space.sm},
  clave: {fontFamily: T.mono, fontSize: 18, fontWeight: '800', color: T.accentInk},
  nombre: {fontSize: 15, lineHeight: 20, fontWeight: '700', color: T.ink},
  datos: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingVertical: T.space.md,
    paddingHorizontal: T.space.lg,
    rowGap: T.space.md,
  },
  dato: {width: '50%', paddingRight: T.space.sm},
  datoValor: {fontSize: 13, fontWeight: '600', color: T.ink, marginTop: 1},
  datoMono: {fontFamily: T.mono},
  datoOk: {color: T.ok},
  datoMuted: {color: T.muted},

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
  paginaTexto: {fontSize: 14, color: T.muted},
  paginaFuerte: {fontWeight: '700', color: T.ink, fontVariant: ['tabular-nums']},

  /* Vacío */
  vacio: {alignItems: 'center', gap: T.space.xs, paddingVertical: 48, paddingHorizontal: T.space.xl},
  vacioIcono: {width: 32, height: 32, marginBottom: T.space.sm},
  vacioTitulo: {fontSize: 16, fontWeight: '700', color: T.ink},
  vacioTexto: {fontSize: 13, color: T.muted, textAlign: 'center'},
});
