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
const titulosKardex = ['Código', 'Fecha y hora', 'Fecha de operación', 'Material', 'Motivo', 'Entrada', 'Salida', 'Unidad', 'Anterior', 'Resultante', 'Obra', 'Actividad', 'Usuario', 'Proveedor o receptor', 'Costo unitario (S/)', 'Documento', 'Observaciones'];
const nombresMotivoStock = { COMPRA: 'Compra', DEVOLUCION: 'Devolución', OTRO: 'Otro ingreso', ENTREGA: 'Entrega', AJUSTE: 'Ajuste' };
let catalogoStock = [];
let kardexStock = [];
let obrasStock = [];
let paginaStock = 1;
let materialStockActual;
let tipoStock;
let puedeMoverStock;
let puedeLeerStock;
let consultaActividadStock = 0;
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

function etiquetaMaterial(material) {
  const etiqueta = document.createElement('span');
  const estado = estadoMaterial(material);
  const clases = { Disponible: 'actividad-completada', 'Stock bajo': 'actividad-ejecucion', Agotado: 'actividad-atrasada', Desactivado: 'actividad-pendiente' };
  etiqueta.className = 'estado-proyecto ' + clases[estado];
  etiqueta.textContent = estado;
  return etiqueta;
}

function opcionesStock(campo, opciones) {
  const anterior = campo.value;
  campo.options.length = 1;
  for (const [id, texto] of opciones) campo.add(new Option(texto, id));
  if ([...campo.options].some(item => item.value === anterior)) campo.value = anterior;
}

async function prepararAlmacen(rol) {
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
    if (obrasStock.length) {
      stockNodo('obra-resumen-almacen').value = obrasStock[0].id;
      stockNodo('obra-consumo-almacen').value = obrasStock[0].id;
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
  mostrarConsumoAlmacen();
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
  const lista = catalogoStock.filter(m => (!estado ? !m.archivado : estadoMaterial(m) === estado) &&
    (!categoria || categoria === (m.ficha?.categoria || 'Sin categoría')) &&
    [m.nombre, codigoStock(m.id)].some(campo => campo.toLocaleLowerCase('es').includes(texto)));
  const limite = 8;
  const paginas = Math.max(1, Math.ceil(lista.length / limite));
  paginaStock = Math.min(paginaStock, paginas);
  const inicio = (paginaStock - 1) * limite;
  const cuerpo = stockNodo('inventario-materiales');
  cuerpo.replaceChildren();
  for (const m of lista.slice(inicio, inicio + limite)) {
    const fila = cuerpo.insertRow();
    for (const valor of [codigoStock(m.id), m.nombre, m.ficha?.categoria, m.ficha?.especificaciones, m.unidad,
      formatoStock.format(m.stock), formatoStock.format(minimoStock(m))]) fila.insertCell().textContent = valor ?? '—';
    fila.insertCell().append(etiquetaMaterial(m));
    const acciones = fila.insertCell();
    acciones.className = 'acciones-proyecto';
    acciones.append(accionProyecto('eye', 'Ver', m, () => abrirAlmacen('detalle', m)));
    if (puedeMoverStock && !m.archivado) acciones.append(accionProyecto('pencil', 'Editar', m, () => abrirAlmacen('editar', m)));
    if (puedeLeerStock) acciones.append(accionProyecto('clipboard-list', 'Kardex de', m, () => {
      stockNodo('filtro-material-kardex').value = m.id;
      mostrarVistaAlmacen('kardex');
      mostrarHistorialAlmacen();
    }));
    if (puedeMoverStock && !m.archivado) acciones.append(accionProyecto('lock-keyhole', 'Desactivar', m, () => abrirAlmacen('archivo', m)));
  }
  stockNodo('contador-material').textContent = lista.length
    ? 'Mostrando ' + (inicio + 1) + '–' + Math.min(inicio + limite, lista.length) + ' de ' + lista.length : 'Sin resultados';
  stockNodo('material-anterior').disabled = paginaStock <= 1;
  stockNodo('material-siguiente').disabled = paginaStock >= paginas;
  stockNodo('alertas-almacen').replaceChildren(...vigentes.filter(m => estadoMaterial(m) !== 'Disponible').slice(0, 5)
    .map(m => elementoStock(m.nombre + ' · ' + cantidadStock(m.stock, m.unidad) + ' / mín. ' + minimoStock(m))));
  if (!stockNodo('alertas-almacen').childElementCount) stockNodo('alertas-almacen').append(elementoStock('Sin alertas de inventario.'));
  window.lucide?.createIcons();
}

function elementoStock(texto) {
  const li = document.createElement('li');
  li.textContent = texto;
  return li;
}

function fechaMovimientoStock(m) { return m.detalle?.operacion.fechaOperacion || fechaStock.format(new Date(m.fecha)); }

function actividadMovimientoStock(m) {
  const actividad = m.detalle?.operacion.actividadId;
  return actividad ? nombresActividadStock.get(actividad) || codigoStock(actividad, 'ACT') : '—';
}

function filaKardex(m) {
  const material = materialStock(m.materialId);
  const d = m.detalle;
  const o = d?.operacion;
  const obra = obrasStock.find(item => item.id === m.proyectoId);
  return [codigoStock(m.id, 'MOV'), horaStock.format(new Date(m.fecha)), fechaMovimientoStock(m), material?.nombre,
    nombresMotivoStock[o?.motivo] || m.tipo, m.tipo === 'ENTRADA' ? m.cantidad : null,
    m.tipo === 'SALIDA' ? m.cantidad : null, material?.unidad, d?.anterior, d?.resultante,
    obra?.nombre || (m.proyectoId ? codigoProyecto(m.proyectoId) : '—'), actividadMovimientoStock(m),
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
    && (!tipo || tipo === m.tipo) && (!desde || fechaMovimientoStock(m) >= desde) && (!hasta || fechaMovimientoStock(m) <= hasta));
}

function mostrarHistorialAlmacen() {
  for (const [tipo, id] of [['ENTRADA', 'tabla-entradas-almacen'], ['SALIDA','tabla-salidas-almacen']]) {
    tablaAlmacen(id, titulosKardex, kardexStock.filter(m => m.tipo === tipo).map(filaKardex));
  }
  tablaAlmacen('historial-stock', titulosKardex, movimientosFiltrados().map(filaKardex));
  stockNodo('movimientos-recientes').replaceChildren(...kardexStock.slice(0,4).map(m => {
    const material = materialStock(m.materialId);
    return elementoStock((m.tipo === 'ENTRADA' ? '+' : '−') + cantidadStock(m.cantidad, material?.unidad || '') +
      ' · ' + (material?.nombre || '') + ' · ' + fechaMovimientoStock(m));
  }));
  if (!kardexStock.length) stockNodo('movimientos-recientes').append(elementoStock('Aún no hay movimientos.'));
}

function esEntregaStock(m) {
  const motivo = m.detalle?.operacion.motivo;
  return motivo === 'ENTREGA' || motivo === 'DEVOLUCION' || !motivo && m.tipo === 'SALIDA';
}

function resumenEntregasStock(movimientos) {
  const grupos = new Map();
  for (const m of movimientos) {
    const grupo = grupos.get(m.materialId) || { material: materialStock(m.materialId), entregado: 0, devuelto: 0 };
    grupo[m.tipo === 'SALIDA' ? 'entregado' : 'devuelto'] += Math.round(m.cantidad * 1000);
    grupos.set(m.materialId, grupo);
  }
  return [...grupos.values()];
}

function mostrarConsumoAlmacen() {
  const obra = stockNodo('obra-consumo-almacen').value;
  const desde = stockNodo('consumo-desde').value;
  const hasta = stockNodo('consumo-hasta').value;
  const movimientos = kardexStock.filter(m => obra && String(m.proyectoId) === obra && esEntregaStock(m)
    && (!desde || fechaMovimientoStock(m) >= desde) && (!hasta || fechaMovimientoStock(m) <= hasta));
  const grupos = resumenEntregasStock(movimientos);
  const graficos = stockNodo('grafico-consumo-almacen');
  graficos.replaceChildren();
  for (const { material, entregado, devuelto } of grupos) {
    const tarjeta = document.createElement('div');
    const titulo = document.createElement('strong');
    titulo.textContent = material.nombre;
    const saldo = document.createElement('p');
    saldo.textContent = 'Entregado ' + cantidadStock(entregado / 1000, material.unidad) + ' · Devuelto '
      + cantidadStock(devuelto / 1000, material.unidad) + ' · Neto ' + cantidadStock((entregado - devuelto) / 1000, material.unidad);
    const barra = document.createElement('progress');
    barra.max = Math.max(entregado, devuelto, 1);
    barra.value = Math.max(0, entregado - devuelto);
    barra.setAttribute('aria-label', 'Proporción neta de ' + material.nombre + ' para el período');
    tarjeta.append(titulo, saldo, barra);
    graficos.append(tarjeta);
  }
  tablaAlmacen('detalle-consumo-almacen', ['Fecha de entrega o devolución', 'Material', 'Actividad', 'Operación', 'Cantidad', 'Costo unitario registrado'],
    movimientos.map(m => [fechaMovimientoStock(m), materialStock(m.materialId)?.nombre, actividadMovimientoStock(m),
      m.tipo === 'SALIDA' ? 'Entrega' : 'Devolución', cantidadStock(m.cantidad, materialStock(m.materialId)?.unidad || ''),
      m.detalle?.operacion.costoUnitario == null ? null : monedaStock.format(m.detalle.operacion.costoUnitario)]));
  const resumen = stockNodo('obra-resumen-almacen').value;
  const fechaLimite = new Date();
  fechaLimite.setDate(fechaLimite.getDate() - 29);
  const ultimos = kardexStock.filter(m => resumen && String(m.proyectoId) === resumen && esEntregaStock(m)
    && fechaMovimientoStock(m) >= fechaStock.format(fechaLimite));
  const filas = resumenEntregasStock(ultimos).slice(0, 4).map(({ material, entregado, devuelto }) =>
    elementoStock(material.nombre + ' · ' + cantidadStock((entregado - devuelto) / 1000, material.unidad) + ' neto'));
  stockNodo('entregas-resumen-almacen').replaceChildren(...(filas.length ? filas : [elementoStock('Sin entregas en los últimos 30 días.')]));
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
  altaMaterial.hidden = !['alta','editar'].includes(modo);
  movimientoStock.hidden = !['ENTRADA','SALIDA'].includes(modo);
  archivoMaterial.hidden = modo !== 'archivo';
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
    const { fechaOperacion, motivo } = movimientoStock.elements;
    fechaOperacion.max = fechaStock.format(new Date());
    fechaOperacion.value = fechaOperacion.max;
    motivo.replaceChildren(...(modo === 'ENTRADA' ? ['COMPRA','DEVOLUCION','OTRO','AJUSTE'] : ['ENTREGA','AJUSTE'])
      .map(valor => new Option(nombresMotivoStock[valor], valor)));
    actualizarMotivoStock();
    actualizarActividadesStock();
    actualizarSaldosStock();
  }
  dialogoStock.showModal();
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
        await datosApi('/api/materiales' + (materialStockActual ? '/' + materialStockActual.id : ''),
          materialStockActual ? 'PUT' : 'POST', { nombre, unidad, ficha });
        mensaje = 'Material guardado.';
      } else if (formulario === archivoMaterial) {
        await datosApi('/api/materiales/' + materialStockActual.id + '/archivo', 'POST', datos);
        mensaje = 'Material desactivado.';
      } else {
        const { materialId, proyectoId, cantidad, ...detalle } = datos;
        detalle.actividadId = Number(detalle.actividadId) || null;
        detalle.costoUnitario = detalle.costoUnitario ? Number(detalle.costoUnitario) : null;
        const guardado = await datosApi('/api/materiales/' + materialId + '/movimientos', 'POST',
          { tipo: tipoStock, cantidad: Number(cantidad), proyectoId: Number(proyectoId) || null, detalle });
        mensaje = 'Movimiento registrado. Saldo: ' + cantidadStock(guardado.detalle.resultante, materialStock(materialId).unidad) + '.';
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
stockNodo('ver-kardex').addEventListener('click', () => mostrarVistaAlmacen('kardex'));
stockNodo('nuevo-material').addEventListener('click', () => abrirAlmacen('alta'));
for (const boton of document.querySelectorAll('#almacen [data-mover]')) boton.addEventListener('click', () => abrirAlmacen(boton.dataset.mover));
selectorMaterial.addEventListener('change', actualizarSaldosStock);
movimientoStock.elements.cantidad.addEventListener('input', actualizarSaldosStock);
movimientoStock.elements.motivo.addEventListener('change', actualizarMotivoStock);
movimientoStock.elements.proyectoId.addEventListener('change', actualizarActividadesStock);
for (const id of filtrosKardex) stockNodo(id).addEventListener('change', mostrarHistorialAlmacen);
for (const id of ['obra-consumo-almacen','consumo-desde','consumo-hasta','obra-resumen-almacen']) stockNodo(id).addEventListener('change', mostrarConsumoAlmacen);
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
