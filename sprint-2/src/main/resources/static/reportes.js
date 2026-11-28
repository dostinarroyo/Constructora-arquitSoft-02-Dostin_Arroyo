const tipoReporte = document.querySelector('#tipo-reporte');
const exportarReporte = document.querySelector('#exportar-reporte');
const datosReporte = document.querySelector('#datos-reporte');
const estadoReporte = document.querySelector('#estado-reporte');
const etiquetasReporte = {
  PROYECTOS: 'Proyectos y avance', MATERIALES: 'Materiales y existencias',
  PERSONAL: 'Personal y asignaciones', MAQUINARIA: 'Maquinaria',
  FINANZAS: 'Presupuestos y gastos'
};
let reporteActual;
let graficoInicio;
let consultaInicio = 0;

function mostrarIndicadores(contenedor, filas) {
  const tarjetas = document.createDocumentFragment();
  for (const [titulo, valor] of filas) {
    const tarjeta = document.createElement('div');
    tarjeta.className = 'panel indicador';
    const nombre = document.createElement('dt');
    nombre.textContent = titulo;
    const cantidad = document.createElement('dd');
    cantidad.textContent = valor;
    tarjeta.append(nombre, cantidad);
    tarjetas.append(tarjeta);
  }
  contenedor.replaceChildren(tarjetas);
}

async function cargarResumenGerencial() {
  const consulta = ++consultaInicio;
  const estado = document.querySelector('#estado-inicio');
  estado.textContent = 'Cargando resumen…';
  try {
    const [panel, proyectos] = await Promise.all([
      datosApi('/api/reportes/panel'), datosApi('/api/reportes/proyectos')
    ]);
    if (consulta !== consultaInicio) return;
    mostrarIndicadores(document.querySelector('#indicadores-gerencia'), panel.filas);
    const activas = proyectos.filas.filter(([, estadoObra]) => estadoObra === 'EN_EJECUCION');
    const tabla = document.createElement('table');
    const cabecera = tabla.createTHead().insertRow();
    for (const titulo of ['Obra', 'Actividades', 'Avance']) {
      const celda = document.createElement('th');
      celda.scope = 'col';
      celda.textContent = titulo;
      cabecera.append(celda);
    }
    const cuerpo = tabla.createTBody();
    for (const [obra, , actividades, avance] of activas) {
      const fila = cuerpo.insertRow();
      for (const valor of [obra, actividades, avance + ' %']) fila.insertCell().textContent = valor;
    }
    document.querySelector('#obras-en-ejecucion').replaceChildren(activas.length ? tabla : 'No hay obras en ejecución.');
    mostrarAvanceInicio(proyectos.filas);
    estado.textContent = '';
  } catch (error) {
    if (consulta === consultaInicio) estado.textContent = error.message;
  }
}

function mostrarAvanceInicio(obras) {
  const lista = document.querySelector('#datos-avance-inicio');
  lista.replaceChildren();
  for (const [nombre, , , avance] of obras) {
    const item = document.createElement('li');
    item.textContent = nombre + ' · ' + avance + ' %';
    lista.append(item);
  }
  const canvas = document.querySelector('#grafico-avance');
  graficoInicio?.destroy();
  canvas.parentElement.hidden = !window.Chart || !obras.length;
  lista.closest('details').open = canvas.parentElement.hidden;
  if (!canvas.parentElement.hidden) {
    const visibles = [...obras].sort((a, b) => Number(b[3]) - Number(a[3])).slice(0, 8);
    graficoInicio = new Chart(canvas, {
      type: 'bar',
      data: {
        labels: visibles.map(([nombre]) => nombre),
        datasets: [{ data: visibles.map(obra => Number(obra[3])), backgroundColor: '#26815a', borderRadius: 4 }]
      },
      options: {
        indexAxis: 'y', maintainAspectRatio: false, animation: false,
        scales: { x: { min: 0, max: 100, ticks: { callback: valor => valor + '%' } } },
        plugins: { legend: { display: false } }
      }
    });
  }
}

async function prepararReportes() {
  const disponibles = await datosApi('/api/reportes');
  for (const tipo of disponibles) tipoReporte.add(new Option(etiquetasReporte[tipo], tipo));
  await cargarReporte();
}

async function cargarReporte() {
  const tipo = tipoReporte.value;
  reporteActual = null;
  exportarReporte.disabled = true;
  estadoReporte.textContent = 'Cargando reporte…';
  try {
    const reporte = await datosApi('/api/reportes/' + tipo.toLowerCase());
    if (tipoReporte.value !== tipo) return;
    const tabla = document.createElement('table');
    const cabecera = tabla.createTHead().insertRow();
    for (const columna of reporte.columnas) {
      const celda = document.createElement('th');
      celda.scope = 'col';
      celda.textContent = columna;
      cabecera.append(celda);
    }
    const cuerpo = tabla.createTBody();
    for (const fila of reporte.filas) {
      const registro = cuerpo.insertRow();
      for (const valor of fila) registro.insertCell().textContent = valor;
    }
    datosReporte.replaceChildren(tabla);
    estadoReporte.textContent = reporte.filas.length ? '' : 'No hay datos para este reporte.';
    reporteActual = reporte;
    exportarReporte.disabled = false;
  } catch (error) {
    if (tipoReporte.value === tipo) {
      datosReporte.replaceChildren();
      estadoReporte.textContent = error.message;
    }
  }
}

function columnaCsv(valor) {
  const texto = /^[\s]*[=+@-]|^[\t\r\n]/.test(valor) ? "'" + valor : valor;
  return '"' + texto.replaceAll('"', '""') + '"';
}

tipoReporte.addEventListener('change', cargarReporte);
exportarReporte.addEventListener('click', () => {
  if (!reporteActual) return;
  const filas = [reporteActual.columnas, ...reporteActual.filas];
  const csv = '\ufeff' + filas.map(fila => fila.map(columnaCsv).join(',')).join('\r\n');
  const uri = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const descarga = document.createElement('a');
  descarga.href = uri;
  descarga.download = 'constructorasys-' + tipoReporte.value.toLowerCase() + '.csv';
  descarga.click();
  setTimeout(() => URL.revokeObjectURL(uri), 1000);
});
