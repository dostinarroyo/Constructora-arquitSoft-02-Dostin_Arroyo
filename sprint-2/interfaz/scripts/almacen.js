const stockNodo = id => document.getElementById(id);
const altaMaterial = stockNodo('alta-material');
const movimientoStock = stockNodo('movimiento-stock');
const archivoMaterial = stockNodo('archivar-material');
const dialogoStock = stockNodo('dialogo-almacen');
const selectorMaterial = stockNodo('material-stock');
const estadoAlmacen = stockNodo('estado-almacen');
const formatoStock = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 });
const fechaStock = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' });
const horaStock = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
const monedaStock = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' });
const unidadesDiscretasStock = new Set(['unidad','unidades','varilla','varillas','bolsa','bolsas','tubo','tubos','caja','cajas','pieza','piezas','rollo','rollos']);
const filtrosKardex = ['filtro-material-kardex', 'filtro-obra-stock', 'filtro-tipo-kardex', 'filtro-desde-stock', 'filtro-hasta-stock'];
const titulosKardex = ['Código', 'Fecha y hora de registro', 'Fecha de operación', 'Material', 'Tipo', 'Motivo', 'Entrada', 'Salida', 'Unidad', 'Stock anterior', 'Stock resultante', 'Obra', 'Actividad', 'Responsable', 'Proveedor o receptor', 'Costo unitario (S/)', 'Documento', 'Observaciones'];
const nombresMotivoStock = { COMPRA: 'Compra', DEVOLUCION: 'Devolución', OTRO: 'Otro ingreso', ENTREGA: 'Entrega', AJUSTE: 'Ajuste' };
let catalogoStock = [];
let kardexStock = [];
let obrasStock = [];
let paginaStock = 1;
let materialStockActual;
let tipoStock;
let puedeMoverStock;
let puedeLeerStock;
let usuarioAlmacen;
let consultaActividadStock = 0;
const consultasConsumoStock = new Map();
const nombresActividadStock = new Map();

function codigoStock(id, prefijo = 'MAT') {
  return prefijo + '-' + String(id).padStart(3, '0');
}

function cantidadStock(cantidad, unidad) {
  return formatoStock.format(cantidad) + ' ' + unidad;
}

function minimoStock(material) { return material.ficha?.minimo ?? 0; }

function estadoMaterial(material) {
  if (material.archivado) return 'Desactivado';
  if (material.stock === 0) return 'Agotado';
  return material.stock <= minimoStock(material) ? 'Stock bajo' : 'Disponible';
}

function tieneAlertaStock(material) {
  return !material.archivado && estadoMaterial(material) !== 'Disponible';
}

function etiquetaMaterial(material) {
  const etiqueta = document.createElement('span');
  const estado = estadoMaterial(material);
  const estilos = { Disponible: ['stock-disponible', 'circle-check'], 'Stock bajo': ['stock-bajo', 'triangle-alert'],
    Agotado: ['stock-agotado', 'circle-x'], Desactivado: ['stock-desactivado', 'lock-keyhole'] };
  etiqueta.className = 'estado-proyecto ' + estilos[estado][0];
  etiqueta.append(iconoStock(estilos[estado][1]), estado);
  return etiqueta;
}

function iconoStock(nombre) {
  const icono = document.createElement('i');
  icono.dataset.lucide = nombre;
  icono.setAttribute('aria-hidden', 'true');
  return icono;
}

function iconoMaterial(material) {
  const categoria = (material.ficha?.categoria || material.nombre).toLocaleLowerCase('es');
  if (/acero|fierro/.test(categoria)) return 'layers';
  if (/cemento|arena|árido|piedra|agregado|albañilería|ladrillo/.test(categoria)) return 'brick-wall';
  if (/pintura/.test(categoria)) return 'paint-roller';
  return 'package';
}

function opcionesStock(campo, opciones) {
  const anterior = campo.value;
  campo.options.length = 1;
  for (const [id, texto] of opciones) campo.add(new Option(texto, id));
  if ([...campo.options].some(item => item.value === anterior)) campo.value = anterior;
}

async function prepararAlmacen({ usuario, rol }) {
  usuarioAlmacen = usuario;
  puedeMoverStock = rol === 'ALMACEN';
  puedeLeerStock = puedeMoverStock || rol === 'REVISION';
  stockNodo('acciones-almacen').hidden = !puedeMoverStock;
  document.querySelectorAll('#almacen [data-mover]').forEach(item => { item.hidden = !puedeMoverStock; });
  document.querySelectorAll('[data-lectura-almacen]').forEach(item => { item.hidden = !puedeLeerStock; });
  if (puedeLeerStock) {
    obrasStock = await datosApi('/api/proyectos');
    for (const id of ['obra-movimiento-stock', 'filtro-obra-stock', 'obra-consumo-almacen', 'obra-resumen-almacen']) {
      opcionesStock(stockNodo(id), obrasStock.map(o => [o.id, codigoProyecto(o.id) + ' · ' + o.nombre]));
    }
  }
  await recargarAlmacen();
}

async function recargarAlmacen() {
  [catalogoStock, kardexStock] = await Promise.all([
    datosApi('/api/materiales'), puedeLeerStock ? datosApi('/api/materiales/kardex') : []
  ]);
  const opciones = catalogoStock.map(m => [m.id, codigoStock(m.id) + ' · ' + m.nombre + (m.ficha?.especificaciones ? ' · ' + m.ficha.especificaciones : '')]);
  opcionesStock(selectorMaterial, opciones.filter(([id]) => !materialStock(id).archivado));
  opcionesStock(stockNodo('filtro-material-kardex'), opciones);
  const categorias = [...new Set(catalogoStock.map(m => m.ficha?.categoria || 'Sin categoría'))].sort();
  opcionesStock(stockNodo('filtro-categoria-stock'), categorias.map(c => [c,c]));
  mostrarInventario();
  mostrarHistorialAlmacen();
  if (puedeLeerStock) {
    const obraReciente = kardexStock.find(m => esEntregaStock(m) && obrasStock.some(o => o.id === m.proyectoId));
    for (const id of ['obra-consumo-almacen', 'obra-resumen-almacen']) {
      const selector = stockNodo(id);
      if (!selector.value && obrasStock.length) selector.value = obraReciente?.proyectoId ?? obrasStock[0].id;
    }
    await Promise.all([mostrarConsumoAlmacen(), mostrarResumenConsumoStock()]);
  }
}

function materialStock(id) { return catalogoStock.find(m => String(m.id) === String(id)); }

function mostrarInventario() {
  const vigentes = catalogoStock.filter(m => !m.archivado);
  stockNodo('mat-total').textContent = vigentes.length;
  for (const [id, estado] of [['disponible','Disponible'], ['bajo','Stock bajo'], ['agotado','Agotado']]) {
    stockNodo('mat-' + id).textContent = vigentes.filter(m => estadoMaterial(m) === estado).length;
  }
  const texto = stockNodo('buscar-material').value.trim().toLocaleLowerCase('es');
  const estado = stockNodo('filtro-estado-stock').value;
  const categoria = stockNodo('filtro-categoria-stock').value;
  const lista = catalogoStock.filter(m => (!estado ? !m.archivado : estado === 'alertas' ? tieneAlertaStock(m) : estadoMaterial(m) === estado) &&
    (!categoria || categoria === (m.ficha?.categoria || 'Sin categoría')) &&
    [m.nombre, codigoStock(m.id)].some(campo => campo.toLocaleLowerCase('es').includes(texto)));
  const limite = 6;
  const paginas = Math.max(1, Math.ceil(lista.length / limite));
  paginaStock = Math.min(paginaStock, paginas);
  const inicio = (paginaStock - 1) * limite;
  const cuerpo = stockNodo('inventario-materiales');
  cuerpo.replaceChildren();
  for (const m of lista.slice(inicio, inicio + limite)) {
    const fila = cuerpo.insertRow();
    fila.insertCell().textContent = codigoStock(m.id);
    const nombre = document.createElement('span');
    nombre.className = 'nombre-material-almacen';
    nombre.append(iconoStock(iconoMaterial(m)), m.nombre);
    fila.insertCell().append(nombre);
    const categoriaMaterial = document.createElement('span');
    categoriaMaterial.className = 'categoria-material-almacen';
    categoriaMaterial.textContent = m.ficha?.categoria || '—';
    fila.insertCell().append(categoriaMaterial);
    for (const valor of [m.ficha?.especificaciones, m.unidad, formatoStock.format(m.stock),
      formatoStock.format(minimoStock(m))]) fila.insertCell().textContent = valor ?? '—';
    fila.insertCell().append(etiquetaMaterial(m));
    const acciones = fila.insertCell();
    acciones.className = 'acciones-proyecto';
    acciones.append(accionProyecto('eye', 'Ver', m, () => abrirAlmacen('detalle', m)));
    if (puedeMoverStock && !m.archivado) acciones.append(accionProyecto('pencil', 'Editar', m, () => abrirAlmacen('editar', m)));
    if (puedeLeerStock) acciones.append(accionProyecto('clipboard-list', 'Kardex de', m, () => {
      for (const id of filtrosKardex) stockNodo(id).value = '';
      stockNodo('filtro-material-kardex').value = m.id;
      mostrarVistaAlmacen('kardex');
      mostrarHistorialAlmacen();
    }));
  }
  stockNodo('contador-material').textContent = lista.length
    ? 'Mostrando ' + (inicio + 1) + '–' + Math.min(inicio + limite, lista.length) + ' de ' + lista.length : 'Sin resultados';
  stockNodo('material-anterior').disabled = paginaStock <= 1;
  stockNodo('material-siguiente').disabled = paginaStock >= paginas;
  stockNodo('pagina-material').textContent = paginaStock + ' / ' + paginas;
  stockNodo('alertas-almacen').replaceChildren(...vigentes.filter(tieneAlertaStock).slice(0, 5)
    .map(m => {
      const boton = document.createElement('button');
      boton.type = 'button';
      boton.className = 'alerta-material-almacen';
      const agotado = estadoMaterial(m) === 'Agotado';
      const indicador = document.createElement('span');
      indicador.className = agotado ? 'stock-agotado' : 'stock-bajo';
      indicador.append(iconoStock(agotado ? 'circle-x' : 'triangle-alert'));
      boton.append(indicador, textoResumenStock(m.nombre, estadoMaterial(m) + ' · ' +
        cantidadStock(m.stock, m.unidad) + ' / mín. ' + cantidadStock(minimoStock(m), m.unidad)));
      boton.addEventListener('click', () => abrirAlmacen('detalle', m));
      const fila = document.createElement('li');
      fila.append(boton);
      return fila;
    }));
  if (!stockNodo('alertas-almacen').childElementCount) stockNodo('alertas-almacen').append(elementoStock('Sin alertas de inventario.'));
  window.lucide?.createIcons();
}

function elementoStock(texto) {
  const li = document.createElement('li');
  li.textContent = texto;
  return li;
}

function textoResumenStock(titulo, detalle) {
  const texto = document.createElement('span');
  const nombre = document.createElement('strong');
  const dato = document.createElement('small');
  nombre.textContent = titulo;
  dato.textContent = detalle;
  texto.append(nombre, dato);
  return texto;
}

function fechaMovimientoStock(m) { return m.detalle?.operacion.fechaOperacion || fechaStock.format(new Date(m.fecha)); }

function actividadMovimientoStock(m) {
  const actividad = m.detalle?.operacion.actividadId;
  return actividad ? nombresActividadStock.get(actividad) || codigoStock(actividad, 'ACT') : '—';
}

function nombreObraStock(id) {
  if (!id) return '—';
  return obrasStock.find(obra => obra.id === id)?.nombre || codigoProyecto(id);
}

function filaKardex(m) {
  const material = materialStock(m.materialId);
  const d = m.detalle;
  const o = d?.operacion;
  return [codigoStock(m.id, 'MOV'), horaStock.format(new Date(m.fecha)), fechaMovimientoStock(m), material?.nombre,
    m.tipo === 'ENTRADA' ? 'Entrada' : 'Salida', nombresMotivoStock[o?.motivo], m.tipo === 'ENTRADA' ? m.cantidad : null,
    m.tipo === 'SALIDA' ? m.cantidad : null, material?.unidad, d?.anterior, d?.resultante,
    nombreObraStock(m.proyectoId), actividadMovimientoStock(m),
    m.usuario, o?.contraparte, o?.costoUnitario, o?.documento, o?.observaciones];
}

function tablaAlmacen(id, titulos, filas) {
  const destino = stockNodo(id);
  destino.replaceChildren();
  if (!filas.length) {
    destino.textContent = 'Sin movimientos para mostrar.';
    return;
  }
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const titulo of titulos) {
    const celda = document.createElement('th');
    celda.scope = 'col';
    celda.textContent = titulo;
    cabecera.append(celda);
  }
  const cuerpo = tabla.createTBody();
  for (const valores of filas) {
    const fila = cuerpo.insertRow();
    for (const valor of valores) fila.insertCell().textContent = valor ?? '—';
  }
  destino.append(tabla);
}

function movimientosFiltrados() {
  const [material, obra, tipo, desde, hasta] = filtrosKardex.map(id => stockNodo(id).value);
  return kardexStock.filter(m => (!material || String(m.materialId) === material) && (!obra || String(m.proyectoId) === obra)
    && (!tipo || tipo === m.tipo) && (!desde || fechaMovimientoStock(m) >= desde) && (!hasta || fechaMovimientoStock(m) <= hasta))
    .sort((a, b) => fechaMovimientoStock(b).localeCompare(fechaMovimientoStock(a)) || b.id - a.id);
}

function mostrarHistorialAlmacen() {
  const titulos = ['Código', 'Fecha de operación', 'Material', 'Cantidad', 'Motivo'];
  const filaHistorial = m => {
    const material = materialStock(m.materialId);
    const operacion = m.detalle?.operacion;
    return [codigoStock(m.id, 'MOV'), fechaMovimientoStock(m), material?.nombre,
      cantidadStock(m.cantidad, material?.unidad || ''), nombresMotivoStock[operacion?.motivo]];
  };
  tablaAlmacen('tabla-entradas-almacen', [...titulos, 'Proveedor o remitente', 'Documento', 'Responsable'],
    kardexStock.filter(m => m.tipo === 'ENTRADA').map(m => [
      ...filaHistorial(m), m.detalle?.operacion.contraparte, m.detalle?.operacion.documento, m.usuario
    ]));
  tablaAlmacen('tabla-salidas-almacen', [...titulos, 'Obra', 'Receptor', 'Responsable'],
    kardexStock.filter(m => m.tipo === 'SALIDA').map(m => [
      ...filaHistorial(m), nombreObraStock(m.proyectoId), m.detalle?.operacion.contraparte, m.usuario
    ]));
  tablaAlmacen('historial-stock', titulosKardex, movimientosFiltrados().map(filaKardex));
  stockNodo('movimientos-recientes').replaceChildren(...kardexStock.slice(0, 3).map(m => {
    const material = materialStock(m.materialId);
    const entrada = m.tipo === 'ENTRADA';
    const fila = document.createElement('li');
    const tipo = document.createElement('span');
    tipo.className = 'estado-proyecto ' + (entrada ? 'stock-disponible' : 'stock-bajo');
    tipo.append(iconoStock(entrada ? 'arrow-down' : 'arrow-up'), entrada ? 'Entrada' : 'Salida');
    fila.append(tipo, textoResumenStock(material?.nombre || codigoStock(m.materialId),
      (entrada ? '+' : '−') + cantidadStock(m.cantidad, material?.unidad || '') + ' · ' + horaStock.format(new Date(m.fecha))));
    return fila;
  }));
  if (!kardexStock.length) stockNodo('movimientos-recientes').append(elementoStock('Aún no hay movimientos.'));
  window.lucide?.createIcons();
}

function esEntregaStock(m) {
  const motivo = m.detalle?.operacion.motivo;
  return motivo === 'ENTREGA' || motivo === 'DEVOLUCION' || !motivo && m.tipo === 'SALIDA';
}

async function cargarConsumoStock(destino, obra, desde, hasta, dibujar) {
  const turno = Symbol();
  consultasConsumoStock.set(destino, turno);
  destino.textContent = obra ? 'Cargando consumo…' : 'Selecciona una obra.';
  if (!obra) return;
  const filtros = new URLSearchParams();
  if (desde) filtros.set('desde', desde);
  if (hasta) filtros.set('hasta', hasta);
  try {
    const consumo = await datosApi('/api/materiales/consumo/' + obra + '?' + filtros);
    if (consultasConsumoStock.get(destino) === turno) dibujar(consumo);
  } catch (error) {
    if (consultasConsumoStock.get(destino) === turno) destino.textContent = error.message;
  }
}

async function mostrarConsumoAlmacen() {
  const obra = stockNodo('obra-consumo-almacen').value;
  const desde = stockNodo('consumo-desde').value;
  const hasta = stockNodo('consumo-hasta').value;
  const movimientos = kardexStock.filter(m => obra && String(m.proyectoId) === obra && esEntregaStock(m)
    && (!desde || fechaMovimientoStock(m) >= desde) && (!hasta || fechaMovimientoStock(m) <= hasta));
  const graficos = stockNodo('grafico-consumo-almacen');
  tablaAlmacen('detalle-consumo-almacen', ['Fecha de entrega o devolución', 'Material', 'Actividad', 'Operación', 'Cantidad', 'Costo unitario registrado'],
    movimientos.map(m => [fechaMovimientoStock(m), materialStock(m.materialId)?.nombre, actividadMovimientoStock(m),
      m.tipo === 'SALIDA' ? 'Entrega' : 'Devolución', cantidadStock(m.cantidad, materialStock(m.materialId)?.unidad || ''),
      m.detalle?.operacion.costoUnitario == null ? null : monedaStock.format(m.detalle.operacion.costoUnitario)]));
  await cargarConsumoStock(graficos, obra, desde, hasta, consumo => {
    graficos.replaceChildren(...consumo.map(({ nombre, unidad, entregado, devuelto, neto }) => {
      const tarjeta = document.createElement('div');
      tarjeta.append(textoResumenStock(nombre, 'Entregado ' + cantidadStock(entregado, unidad) +
        ' · Devuelto ' + cantidadStock(devuelto, unidad) + ' · Neto ' + cantidadStock(neto, unidad)));
      return tarjeta;
    }));
    if (!consumo.length) graficos.textContent = 'Sin entregas ni devoluciones en este período.';
  });
}

async function mostrarResumenConsumoStock() {
  const destino = stockNodo('entregas-resumen-almacen');
  const hoy = new Date();
  const desde = new Date(hoy.getTime() - 29 * 86400000);
  await cargarConsumoStock(destino, stockNodo('obra-resumen-almacen').value, fechaStock.format(desde), fechaStock.format(hoy), consumo => {
    destino.replaceChildren(...consumo.slice(0, 4).map(({ nombre, unidad, neto }) => {
      const fila = document.createElement('li');
      fila.append(textoResumenStock(nombre, cantidadStock(neto, unidad) + ' neto'));
      return fila;
    }));
    if (!consumo.length) destino.append(elementoStock('Sin entregas en los últimos 30 días.'));
  });
}

function mostrarVistaAlmacen(vista) {
  for (const boton of document.querySelectorAll('[data-vista-almacen]')) {
    const activa = boton.dataset.vistaAlmacen === vista;
    boton.setAttribute('aria-pressed', activa);
    stockNodo('vista-almacen-' + boton.dataset.vistaAlmacen).hidden = !activa;
  }
}

function abrirAlmacen(modo, material) {
  materialStockActual = material;
  const nombres = { alta:'Nuevo material', editar:'Editar material', detalle:'Detalle del material', archivo:'Desactivar material',
    ENTRADA:'Registrar entrada', SALIDA:'Registrar salida' };
  stockNodo('titulo-dialogo-almacen').textContent = nombres[modo];
  stockNodo('mensaje-dialogo-almacen').textContent = '';
  const detalle = stockNodo('detalle-material-almacen');
  detalle.replaceChildren();
  for (const formulario of [altaMaterial, movimientoStock, archivoMaterial]) formulario.reset();
  stockNodo('codigo-material-almacen').textContent = material ? 'Código ' + codigoStock(material.id) : 'El código se asigna al guardar.';
  altaMaterial.elements.unidad.readOnly = modo === 'editar' && kardexStock.some(m => m.materialId === material.id);
  altaMaterial.hidden = !['alta','editar'].includes(modo);
  movimientoStock.hidden = !['ENTRADA','SALIDA'].includes(modo);
  archivoMaterial.hidden = modo !== 'archivo';
  stockNodo('desactivar-material-detalle').hidden = modo !== 'detalle' || !puedeMoverStock || material.archivado;
  if (modo === 'editar') {
    const campos = { nombre: material.nombre, unidad: material.unidad, ...material.ficha };
    for (const [campo, valor] of Object.entries(campos)) altaMaterial.elements[campo].value = valor ?? '';
  }
  if (modo === 'detalle' || modo === 'archivo') {
    const campos = [['Código', codigoStock(material.id)], ['Nombre', material.nombre], ['Unidad', material.unidad],
      ['Categoría', material.ficha?.categoria], ['Especificaciones', material.ficha?.especificaciones],
      ['Descripción', material.ficha?.descripcion], ['Ubicación', material.ficha?.ubicacion],
      ['Stock', cantidadStock(material.stock, material.unidad)], ['Mínimo', minimoStock(material)],
      ['Conversión', material.ficha?.factor ? cantidadStock(material.ficha.factor, material.ficha.unidadConversion) : null]];
    for (const [campo, valor] of campos) {
      const grupo = document.createElement('div');
      const titulo = document.createElement('dt');
      const dato = document.createElement('dd');
      titulo.textContent = campo;
      dato.textContent = valor ?? '—';
      grupo.append(titulo,dato);
      detalle.append(grupo);
    }
  }
  if (!movimientoStock.hidden) {
    tipoStock = modo;
    stockNodo('responsable-movimiento-stock').textContent = 'Responsable: ' + usuarioAlmacen + ' · El código se asigna al confirmar.';
    const { fechaOperacion, motivo } = movimientoStock.elements;
    fechaOperacion.max = fechaStock.format(new Date());
    fechaOperacion.value = fechaOperacion.max;
    motivo.replaceChildren(...(modo === 'ENTRADA' ? ['COMPRA','DEVOLUCION','OTRO','AJUSTE'] : ['ENTREGA','AJUSTE'])
      .map(valor => new Option(nombresMotivoStock[valor], valor)));
    actualizarMotivoStock();
    actualizarActividadesStock();
    actualizarSaldosStock();
  }
  if (!dialogoStock.open) dialogoStock.showModal();
}

function actualizarMotivoStock() {
  const campos = movimientoStock.elements;
  const motivo = campos.motivo.value;
  campos.proyectoId.required = tipoStock === 'SALIDA' || motivo === 'DEVOLUCION';
  campos.contraparte.required = tipoStock === 'SALIDA' && motivo !== 'AJUSTE';
  campos.observaciones.required = motivo === 'AJUSTE' || motivo === 'OTRO';
  campos.documento.required = motivo === 'AJUSTE';
  stockNodo('etiqueta-contraparte-stock').querySelector('span').textContent = tipoStock === 'SALIDA' ? 'Responsable de recepción' : 'Proveedor o remitente';
}

async function actualizarActividadesStock() {
  const turno = ++consultaActividadStock;
  const { proyectoId, actividadId } = movimientoStock.elements;
  actividadId.options.length = 1;
  actividadId.value = '';
  if (!proyectoId.value) return;
  try {
    const actividades = await datosApi('/api/proyectos/' + proyectoId.value + '/actividades');
    if (turno !== consultaActividadStock) return;
    opcionesStock(actividadId, actividades.map(a => [a.id, a.nombre]));
    for (const actividad of actividades) nombresActividadStock.set(actividad.id, actividad.nombre);
  } catch (error) {
    if (turno === consultaActividadStock) stockNodo('mensaje-dialogo-almacen').textContent = error.message;
  }
}

function actualizarSaldosStock() {
  const material = materialStock(selectorMaterial.value);
  const cantidad = movimientoStock.elements.cantidad;
  const entero = material?.ficha && unidadesDiscretasStock.has(material.unidad.toLowerCase());
  cantidad.step = entero ? '1' : '0.001';
  cantidad.min = cantidad.step;
  if (material && tipoStock === 'SALIDA') cantidad.max = material.stock;
  else cantidad.removeAttribute('max');
  stockNodo('unidad-movimiento-stock').textContent = material ? '(' + material.unidad + ')' : '';
  stockNodo('saldos-movimiento-stock').textContent = material
    ? 'Existencias: ' + cantidadStock(material.stock, material.unidad) + ' · Saldo previsto: '
      + cantidadStock(material.stock + (tipoStock === 'SALIDA' ? -1 : 1) * (Number(cantidad.value) || 0), material.unidad)
    : 'Selecciona el material para consultar sus existencias.';
}

for (const formulario of [altaMaterial, movimientoStock, archivoMaterial]) {
  formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (!puedeMoverStock) return;
    const boton = evento.submitter;
    boton.disabled = true;
    try {
      const datos = Object.fromEntries(new FormData(formulario));
      let mensaje;
      if (formulario === altaMaterial) {
        const { nombre, unidad, ...ficha } = datos;
        ficha.minimo = Number(ficha.minimo);
        ficha.factor = ficha.factor ? Number(ficha.factor) : null;
        const guardado = await datosApi('/api/materiales' + (materialStockActual ? '/' + materialStockActual.id : ''),
          materialStockActual ? 'PUT' : 'POST', { nombre, unidad, ficha });
        mensaje = codigoStock(guardado.id) + ' guardado.';
      } else if (formulario === archivoMaterial) {
        await datosApi('/api/materiales/' + materialStockActual.id + '/archivo', 'POST', datos);
        mensaje = 'Material desactivado.';
      } else {
        const { materialId, proyectoId, cantidad, ...detalle } = datos;
        const material = materialStock(materialId);
        if (tipoStock === 'SALIDA' && !window.confirm('¿Confirmas la salida de ' +
          cantidadStock(Number(cantidad), material.unidad) + ' de ' + material.nombre + '?')) return;
        detalle.actividadId = Number(detalle.actividadId) || null;
        detalle.costoUnitario = detalle.costoUnitario ? Number(detalle.costoUnitario) : null;
        const guardado = await datosApi('/api/materiales/' + materialId + '/movimientos', 'POST',
          { tipo: tipoStock, cantidad: Number(cantidad), proyectoId: Number(proyectoId) || null, detalle });
        mensaje = codigoStock(guardado.id, 'MOV') + ' registrado. Saldo: ' + cantidadStock(guardado.detalle.resultante, material.unidad) + '.';
      }
      dialogoStock.close();
      estadoAlmacen.textContent = mensaje;
      await recargarAlmacen();
    } catch (error) {
      (dialogoStock.open ? stockNodo('mensaje-dialogo-almacen') : estadoAlmacen).textContent = error.message;
    } finally { boton.disabled = false; }
  });
}

for (const boton of document.querySelectorAll('[data-vista-almacen]')) boton.addEventListener('click', () => mostrarVistaAlmacen(boton.dataset.vistaAlmacen));
stockNodo('ver-kardex').addEventListener('click', () => {
  for (const id of filtrosKardex) stockNodo(id).value = '';
  mostrarVistaAlmacen('kardex');
  mostrarHistorialAlmacen();
});
stockNodo('nuevo-material').addEventListener('click', () => abrirAlmacen('alta'));
stockNodo('desactivar-material-detalle').addEventListener('click', () => abrirAlmacen('archivo', materialStockActual));
for (const boton of document.querySelectorAll('#almacen [data-mover]')) boton.addEventListener('click', () => abrirAlmacen(boton.dataset.mover));
selectorMaterial.addEventListener('change', actualizarSaldosStock);
movimientoStock.elements.cantidad.addEventListener('input', actualizarSaldosStock);
movimientoStock.elements.motivo.addEventListener('change', actualizarMotivoStock);
movimientoStock.elements.proyectoId.addEventListener('change', actualizarActividadesStock);
for (const id of filtrosKardex) stockNodo(id).addEventListener('change', mostrarHistorialAlmacen);
for (const id of ['obra-consumo-almacen','consumo-desde','consumo-hasta']) stockNodo(id).addEventListener('change', mostrarConsumoAlmacen);
stockNodo('obra-resumen-almacen').addEventListener('change', mostrarResumenConsumoStock);
function filtrarInventarioAlmacen(estado) {
  for (const id of ['buscar-material', 'filtro-categoria-stock', 'filtro-estado-stock']) stockNodo(id).value = '';
  stockNodo('filtro-estado-stock').value = estado;
  paginaStock = 1;
  mostrarInventario();
}
stockNodo('limpiar-filtros-almacen').addEventListener('click', () => filtrarInventarioAlmacen(''));
stockNodo('ver-alertas-almacen').addEventListener('click', () => filtrarInventarioAlmacen('alertas'));
for (const [id, evento] of [['buscar-material','input'], ['filtro-categoria-stock','change'], ['filtro-estado-stock','change']]) {
  stockNodo(id).addEventListener(evento, () => { paginaStock = 1; mostrarInventario(); });
}
for (const [id, delta] of [['material-anterior',-1], ['material-siguiente',1]]) {
  stockNodo(id).addEventListener('click', () => { paginaStock += delta; mostrarInventario(); });
}

stockNodo('exportar-kardex').addEventListener('click', () => {
  const celda = valor => {
    let texto = String(valor ?? '');
    if (typeof valor === 'string' && /^[\s]*[=+@-]/.test(texto)) texto = "'" + texto;
    return '"' + texto.replaceAll('"','""') + '"';
  };
  const contenido = [titulosKardex, ...movimientosFiltrados().map(filaKardex)].map(fila => fila.map(celda).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\ufeff', contenido], { type: 'text/csv;charset=utf-8' }));
  const descarga = document.createElement('a');
  descarga.href = url;
  descarga.download = 'kardex-constructora.csv';
  descarga.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
