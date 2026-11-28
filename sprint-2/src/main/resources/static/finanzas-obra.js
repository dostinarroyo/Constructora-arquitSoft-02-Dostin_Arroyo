const obraFinanzas = document.querySelector('#obra-finanzas');
const presupuestoVigente = document.querySelector('#presupuesto-vigente');
const revisionPresupuesto = document.querySelector('#revision-presupuesto');
const registroGasto = document.querySelector('#registro-gasto');
const movimientosFinanzas = document.querySelector('#movimientos-finanzas');
const estadoFinanzas = document.querySelector('#estado-finanzas');
let puedeEditarFinanzas = false;
const pestanasFinanzas = document.querySelectorAll('[data-panel-finanzas]');
for (const pestana of pestanasFinanzas) {
  pestana.addEventListener('click', () => {
    for (const opcion of pestanasFinanzas) {
      const activa = opcion === pestana;
      opcion.setAttribute('aria-pressed', activa);
      document.getElementById(opcion.dataset.panelFinanzas).hidden = !activa;
    }
  });
}

function rutaFinanzas() {
  return '/api/finanzas/obras/' + obraFinanzas.value;
}

async function cargarFinanzas() {
  const ruta = rutaFinanzas();
  const seleccionada = Boolean(obraFinanzas.value);
  revisionPresupuesto.hidden = !seleccionada || !puedeEditarFinanzas;
  registroGasto.hidden = !seleccionada || !puedeEditarFinanzas;
  movimientosFinanzas.hidden = !seleccionada;
  presupuestoVigente.textContent = '';
  if (!seleccionada) return;
  const { vigente, historial, gastos } = await datosApi(ruta);
  if (ruta !== rutaFinanzas()) return;
  presupuestoVigente.textContent = vigente
    ? 'Presupuesto vigente: ' + mostrarImporte(String(vigente.importe)) + ' · versión ' + vigente.numero
    : 'Esta obra aún no tiene presupuesto.';
  movimientosFinanzas.replaceChildren();
  mostrarHistorial('Versiones del presupuesto', historial,
    item => 'Versión ' + item.numero + ' · ' + item.motivo);
  mostrarHistorial('Gastos registrados', gastos, item => item.concepto);
  const entregas = await datosApi('/api/materiales/entregas/' + obraFinanzas.value);
  if (ruta !== rutaFinanzas()) return;
  const materiales = document.createElement('h3');
  materiales.textContent = 'Costos de referencia de materiales entregados';
  const detalle = document.createElement('ul');
  for (const { material, movimiento } of entregas.filter(item => item.movimiento.detalle?.operacion.costoUnitario != null)) {
    const operacion = movimiento.detalle.operacion;
    const fila = document.createElement('li');
    fila.textContent = [operacion.fechaOperacion, material.nombre, movimiento.cantidad + ' ' + material.unidad,
      operacion.motivo === 'DEVOLUCION' ? 'Devolución' : 'Entrega',
      monedaStock.format(operacion.costoUnitario) + ' por ' + material.unidad].join(' · ');
    detalle.append(fila);
  }
  if (!detalle.childElementCount) {
    const fila = document.createElement('li');
    fila.textContent = 'Sin costos de materiales registrados.';
    detalle.append(fila);
  }
  movimientosFinanzas.append(materiales, detalle);
}

function mostrarHistorial(titulo, elementos, descripcion) {
  const encabezado = document.createElement('h3');
  encabezado.textContent = titulo;
  const lista = document.createElement('ul');
  for (const item of elementos) {
    const fila = document.createElement('li');
    fila.textContent = [descripcion(item), mostrarImporte(String(item.importe)), item.usuario,
      new Date(item.fecha).toLocaleString('es-PE')].join(' · ');
    lista.append(fila);
  }
  movimientosFinanzas.append(encabezado, elementos.length ? lista : document.createElement('p'));
  if (!elementos.length) movimientosFinanzas.lastElementChild.textContent = 'Aún no hay registros.';
}

function prepararFinanzasObra(rol) {
  puedeEditarFinanzas = rol === 'FINANZAS';
  for (const opcion of Array.from(selectorObra.options).slice(1)) {
    obraFinanzas.add(new Option(opcion.textContent, opcion.value));
  }
}

obraFinanzas.addEventListener('change', () => {
  cargarFinanzas().catch(error => { estadoFinanzas.textContent = error.message; });
});

for (const [formularioFinanzas, recurso, mensaje] of [
  [revisionPresupuesto, 'presupuestos', 'Versión guardada.'],
  [registroGasto, 'gastos', 'Gasto registrado.'],
]) {
  formularioFinanzas.addEventListener('submit', async evento => {
    evento.preventDefault();
    const boton = evento.submitter;
    boton.disabled = true;
    try {
      await datosApi(rutaFinanzas() + '/' + recurso, 'POST', Object.fromEntries(new FormData(formularioFinanzas)));
      formularioFinanzas.reset();
      await cargarFinanzas();
      estadoFinanzas.textContent = mensaje;
    } catch (error) {
      estadoFinanzas.textContent = error.message;
    } finally {
      boton.disabled = false;
    }
  });
}
