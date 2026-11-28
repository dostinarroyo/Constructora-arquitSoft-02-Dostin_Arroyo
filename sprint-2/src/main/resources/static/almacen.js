const altaMaterial = document.querySelector('#alta-material');
const selectorMaterial = document.querySelector('#material-stock');
const movimientoStock = document.querySelector('#movimiento-stock');
const historialStock = document.querySelector('#historial-stock');
const estadoAlmacen = document.querySelector('#estado-almacen');
const filtroObraStock = document.querySelector('#filtro-obra-stock');
const filtroDesdeStock = document.querySelector('#filtro-desde-stock');
const filtroHastaStock = document.querySelector('#filtro-hasta-stock');
const buscarMaterial = document.querySelector('#buscar-material');
const filtroEstadoStock = document.querySelector('#filtro-estado-stock');
const panelHistorialStock = document.querySelector('#panel-historial-stock');
const formatoStock = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 3 });
const fechaStock = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' });
let materiales = [];
let movimientosStock = [];
let consultaStock = 0;
let puedeMoverStock = false;
let puedeConsultarMovimientos = false;

async function cargarMateriales(seleccion = selectorMaterial.value) {
  materiales = await datosApi('/api/materiales');
  selectorMaterial.options.length = 1;
  for (const material of materiales) selectorMaterial.add(new Option(material.nombre, material.id));
  selectorMaterial.value = seleccion || materiales[0]?.id || '';
  mostrarInventario();
  await mostrarStock();
}

async function prepararAlmacen(rol) {
  puedeMoverStock = rol === 'ALMACEN';
  puedeConsultarMovimientos = puedeMoverStock || rol === 'REVISION';
  document.querySelector('#acciones-almacen').hidden = !puedeMoverStock;
  if (puedeConsultarMovimientos) {
    const obras = await datosApi('/api/proyectos');
    for (const obra of obras) {
      movimientoStock.elements.proyectoId.add(new Option(obra.nombre, obra.id));
      filtroObraStock.add(new Option(obra.nombre, obra.id));
    }
    document.querySelectorAll('[data-filtro-movimientos]').forEach(filtro => { filtro.hidden = false; });
  }
  await cargarMateriales();
}

async function mostrarStock() {
  const consulta = ++consultaStock;
  const material = materialSeleccionado();
  movimientosStock = [];
  movimientoStock.hidden = true;
  estadoAlmacen.textContent = '';
  document.querySelectorAll('[data-movimiento]').forEach(boton => { boton.disabled = !material; });
  document.querySelector('#existencias').textContent = material
    ? cantidadStock(material.stock, material) : '—';
  mostrarMovimientosStock();
  if (!material || !puedeConsultarMovimientos) return;
  historialStock.textContent = 'Cargando movimientos…';
  try {
    const movimientos = await datosApi('/api/materiales/' + material.id + '/movimientos');
    if (consulta !== consultaStock) return;
    movimientosStock = movimientos;
    mostrarMovimientosStock();
  } catch (error) {
    if (consulta === consultaStock) historialStock.textContent = error.message;
  }
}

function materialSeleccionado() {
  return materiales.find(item => String(item.id) === selectorMaterial.value);
}

function cantidadStock(cantidad, material) {
  return formatoStock.format(cantidad) + ' ' + material.unidad;
}

function mostrarInventario() {
  const resultados = materiales.filter(material => {
    const estado = Number(material.stock) > 0 ? 'disponible' : 'agotado';
    return material.nombre.toLowerCase().includes(buscarMaterial.value.trim().toLowerCase())
      && (!filtroEstadoStock.value || estado === filtroEstadoStock.value);
  });
  const filas = document.createDocumentFragment();
  for (const material of resultados) {
    const fila = document.createElement('tr');
    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'enlace-material';
    boton.textContent = material.nombre;
    boton.addEventListener('click', () => {
      selectorMaterial.value = material.id;
      mostrarStock();
    });
    fila.insertCell().append(boton);
    fila.insertCell().textContent = material.unidad;
    fila.insertCell().textContent = formatoStock.format(material.stock);
    const estado = document.createElement('span');
    const disponible = Number(material.stock) > 0;
    estado.className = disponible ? 'etiqueta-stock disponible' : 'etiqueta-stock agotado';
    estado.textContent = disponible ? 'Disponible' : 'Agotado';
    fila.insertCell().append(estado);
    filas.append(fila);
  }
  document.querySelector('#inventario-materiales').replaceChildren(filas);
  document.querySelector('#inventario-vacio').hidden = resultados.length > 0;
}

function mostrarMovimientosStock() {
  const material = materialSeleccionado();
  const desde = filtroDesdeStock.value;
  const hasta = filtroHastaStock.value;
  const obra = filtroObraStock.value;
  const filtroValido = !desde || !hasta || desde <= hasta;
  const visible = Boolean(material) && puedeConsultarMovimientos;
  panelHistorialStock.hidden = !visible;
  const movimientos = movimientosStock.filter(item => {
    const dia = fechaStock.format(new Date(item.fecha));
    return filtroValido && (!obra || String(item.proyectoId) === obra)
      && (!desde || dia >= desde) && (!hasta || dia <= hasta);
  });
  for (const [tipo, id] of [['ENTRADA', 'entradas-stock'], ['SALIDA', 'salidas-stock']]) {
    const total = movimientos.reduce((suma, item) => item.tipo === tipo
      ? suma + Math.round(Number(item.cantidad) * 1000) : suma, 0);
    document.getElementById(id).textContent = visible && filtroValido ? cantidadStock(total / 1000, material) : '—';
  }
  if (!visible) return;
  const lista = document.createElement('ul');
  lista.className = 'lista-movimientos';
  for (const item of movimientos) {
    const fila = document.createElement('li');
    const fecha = new Date(item.fecha).toLocaleDateString('es-PE', { timeZone: 'America/Lima' });
    const proyecto = Array.from(filtroObraStock.options)
      .find(opcion => opcion.value === String(item.proyectoId));
    const cantidad = document.createElement('strong');
    cantidad.textContent = (item.tipo === 'ENTRADA' ? 'Entrada + ' : 'Salida − ') + cantidadStock(item.cantidad, material);
    cantidad.className = item.tipo === 'ENTRADA' ? 'entrada-stock' : 'salida-stock';
    const detalle = document.createElement('small');
    detalle.textContent = [proyecto?.textContent || 'Almacén central', fecha].join(' · ');
    fila.append(cantidad, detalle);
    lista.append(fila);
  }
  historialStock.replaceChildren(!filtroValido ? 'La fecha final debe ser igual o posterior a la inicial.'
    : movimientos.length ? lista : 'No hay movimientos en este período.');
}

selectorMaterial.addEventListener('change', mostrarStock);
buscarMaterial.addEventListener('input', mostrarInventario);
filtroEstadoStock.addEventListener('change', mostrarInventario);
for (const filtro of [filtroObraStock, filtroDesdeStock, filtroHastaStock]) {
  filtro.addEventListener('change', mostrarMovimientosStock);
}
document.querySelector('#nuevo-material').addEventListener('click', () => {
  movimientoStock.hidden = true;
  altaMaterial.hidden = false;
  altaMaterial.elements.nombre.focus();
});
document.querySelectorAll('[data-movimiento]').forEach(boton => {
  boton.addEventListener('click', () => {
    altaMaterial.hidden = true;
    movimientoStock.hidden = false;
    movimientoStock.elements.tipo.value = boton.dataset.movimiento;
    movimientoStock.elements.cantidad.focus();
  });
});

altaMaterial.addEventListener('submit', async evento => {
  evento.preventDefault();
  const boton = evento.submitter;
  boton.disabled = true;
  try {
    const material = await datosApi('/api/materiales', 'POST', Object.fromEntries(new FormData(altaMaterial)));
    altaMaterial.reset();
    altaMaterial.hidden = true;
    await cargarMateriales(String(material.id));
    estadoAlmacen.textContent = 'Material registrado.';
  } catch (error) {
    estadoAlmacen.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});

movimientoStock.addEventListener('submit', async evento => {
  evento.preventDefault();
  const boton = evento.submitter;
  boton.disabled = true;
  const datos = Object.fromEntries(new FormData(movimientoStock));
  try {
    await datosApi('/api/materiales/' + selectorMaterial.value + '/movimientos', 'POST', {
      ...datos, proyectoId: datos.proyectoId || null,
    });
    movimientoStock.reset();
    await cargarMateriales();
    estadoAlmacen.textContent = 'Movimiento registrado.';
  } catch (error) {
    estadoAlmacen.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});
