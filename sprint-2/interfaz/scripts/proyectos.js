const obraSeguimiento = document.querySelector('#obra-seguimiento');
const detalleObra = document.querySelector('#detalle-obra');
const estadoSeguimiento = document.querySelector('#estado-seguimiento');
const resumenObra = document.querySelector('#resumen-obra');
const tablaSeguimiento = document.querySelector('#tabla-seguimiento');
const estadoDashboard = document.querySelector('#estado-dashboard');
const estadoDetalleProyecto = document.querySelector('#estado-detalle-proyecto');
const edicionObra = document.querySelector('#edicion-obra');
const dialogoProyecto = document.querySelector('#dialogo-proyecto');
const dialogoAltaProyecto = document.querySelector('#dialogo-alta-proyecto');
const tablaProyectos = document.querySelector('#tabla-proyectos');
const buscadorProyecto = document.querySelector('#buscar-proyecto');
const filtroProyecto = document.querySelector('#filtro-proyecto');
const estadosProyecto = { PLANIFICADO: 'Planificado', EN_EJECUCION: 'En ejecución', FINALIZADO: 'Finalizado' };
const iconosEstadoProyecto = { PLANIFICADO: 'calendar-days', EN_EJECUCION: 'hard-hat', FINALIZADO: 'circle-check' };
const camposFichaProyecto = ['tipo', 'cliente', 'ubicacion', 'responsable', 'inicio', 'finEstimado', 'descripcion'];
for (const campo of document.querySelectorAll('[data-ficha-proyecto]')) {
  campo.append(document.querySelector('#campos-ficha-proyecto').content.cloneNode(true));
}
for (const nombre of camposFichaProyecto) {
  dialogoAltaProyecto.querySelector('form#alta-obra').elements[nombre].required = true;
}
dialogoAltaProyecto.querySelector('form#alta-obra').elements.presupuestoContractual.required = true;
let obrasRegistradas = [];
let paginaProyectos = 1;
let graficoProyecto;
let puedeEditarObras = false;
let puedeVerValorizaciones = false;
let consultaSeguimiento = 0;

async function datosApi(ruta, metodo, datos) {
  const opciones = metodo ? {
    method: metodo,
    headers: { 'Content-Type': 'application/json', [proteccion.headerName]: proteccion.token },
    body: JSON.stringify(datos)
  } : {};
  const respuesta = await api(ruta, opciones);
  const resultado = await respuesta.json().catch(() => null);
  if (!respuesta.ok) throw new Error(resultado?.mensaje || 'No se pudo completar la operación.');
  return resultado;
}

async function prepararProyectos(rol) {
  puedeEditarObras = rol === 'PROYECTOS';
  configurarActividades(rol);
  puedeVerValorizaciones = rol === 'REVISION';
  prepararArchivoProyectos(rol);
  try {
    const obras = await datosApi('/api/proyectos/catalogo');
    for (const obra of obras) obraSeguimiento.add(new Option(codigoProyecto(obra.id) + ' · ' + obra.nombre, obra.id));
    obrasRegistradas = obras;
    mostrarCatalogoProyectos();
    document.querySelector('#nuevo-proyecto').hidden = !puedeEditarObras;
    if (obras.length) obraSeguimiento.value = obras[0].id;
    await cargarSeguimiento();
  } catch (error) {
    estadoDashboard.textContent = error.message;
  }
}

function codigoProyecto(id) {
  return 'OBR-' + String(id).padStart(3, '0');
}

async function datosFichaProyecto(formulario, anterior) {
  const ficha = Object.fromEntries(camposFichaProyecto.map(nombre => [nombre, formulario.elements[nombre].value.trim()]));
  const importe = formulario.elements.presupuestoContractual.value;
  const archivo = formulario.elements.foto.files[0];
  if (!archivo && !importe && !anterior && Object.values(ficha).every(valor => !valor)) return undefined;
  if (Object.values(ficha).some(valor => !valor)) throw new Error('Completa los campos de la ficha del proyecto.');
  if (ficha.finEstimado < ficha.inicio) throw new Error('El fin estimado debe ser igual o posterior al inicio.');
  ficha.presupuestoContractual = importe ? Number(importe) : null;
  ficha.foto = anterior?.foto ?? null;
  if (archivo) {
    if (archivo.size > 256000 || !['image/jpeg', 'image/webp'].includes(archivo.type)) {
      throw new Error('Adjunta una fotografía JPEG o WebP de hasta 250 KB.');
    }
    ficha.foto = await new Promise((resolver, rechazar) => {
      const lector = new FileReader();
      lector.addEventListener('load', () => resolver(lector.result));
      lector.addEventListener('error', () => rechazar(new Error('No se pudo leer la fotografía.')));
      lector.readAsDataURL(archivo);
    });
  }
  return ficha;
}

function fechaProyecto(fecha) {
  return fecha ? new Intl.DateTimeFormat('es-PE', { timeZone: 'UTC', dateStyle: 'medium' })
    .format(new Date(fecha + 'T00:00:00Z')) : '—';
}

function mostrarCatalogoProyectos() {
  document.querySelector('#total-obras').textContent = obrasRegistradas.length;
  for (const [estado, id] of [
    ['PLANIFICADO', 'obras-planificadas'], ['EN_EJECUCION', 'obras-en-ejecucion-kpi'], ['FINALIZADO', 'obras-finalizadas']
  ]) document.getElementById(id).textContent = obrasRegistradas.filter(obra => obra.estado === estado).length;

  const filtro = buscadorProyecto.value.trim().toLocaleLowerCase('es');
  const resultados = obrasRegistradas.filter(obra => (!filtroProyecto.value || obra.estado === filtroProyecto.value)
    && [obra.nombre, codigoProyecto(obra.id)].some(texto => texto.toLocaleLowerCase('es').includes(filtro)));
  const limite = 8;
  const totalPaginas = Math.max(1, Math.ceil(resultados.length / limite));
  paginaProyectos = Math.min(totalPaginas, paginaProyectos);
  const cuerpo = tablaProyectos.tBodies[0];
  cuerpo.replaceChildren();
  for (const obra of resultados.slice((paginaProyectos - 1) * limite, paginaProyectos * limite)) {
    const fila = cuerpo.insertRow();
    fila.insertCell().textContent = codigoProyecto(obra.id);
    const nombre = fila.insertCell();
    nombre.className = 'nombre-proyecto-catalogo';
    const fichaVisual = document.createElement('div');
    fichaVisual.className = 'ficha-visual-proyecto';
    const miniatura = document.createElement('span');
    miniatura.className = 'miniatura-proyecto';
    miniatura.setAttribute('aria-hidden', 'true');
    if (obra.ficha?.foto) {
      const foto = document.createElement('img');
      foto.src = obra.ficha.foto;
      foto.alt = '';
      foto.loading = 'lazy';
      miniatura.append(foto);
    } else {
      const icono = document.createElement('i');
      icono.dataset.lucide = 'building-2';
      miniatura.append(icono);
    }
    fichaVisual.append(miniatura, obra.nombre);
    nombre.append(fichaVisual);
    fila.insertCell().textContent = obra.ficha?.ubicacion || '—';
    const etiqueta = document.createElement('span');
    const iconoEstado = document.createElement('i');
    iconoEstado.dataset.lucide = iconosEstadoProyecto[obra.estado];
    iconoEstado.setAttribute('aria-hidden', 'true');
    etiqueta.append(iconoEstado, estadosProyecto[obra.estado]);
    etiqueta.className = 'estado-proyecto estado-' + obra.estado.toLowerCase();
    fila.insertCell().append(etiqueta);
    const avance = fila.insertCell();
    const barra = document.createElement('progress');
    barra.max = 100;
    barra.value = obra.avance;
    barra.setAttribute('aria-label', 'Avance de ' + obra.nombre);
    avance.className = 'avance-catalogo';
    avance.append(obra.avance + ' %', barra);
    fila.insertCell().textContent = fechaProyecto(obra.ficha?.inicio);
    fila.insertCell().textContent = fechaProyecto(obra.ficha?.finEstimado);
    fila.insertCell().textContent = obra.ficha?.responsable || '—';
    const acciones = fila.insertCell();
    acciones.className = 'acciones-proyecto';
    acciones.append(accionProyecto('eye', 'Ver', obra, () => abrirDetalleProyecto(obra.id)));
    if (puedeEditarObras) acciones.append(accionProyecto('pencil', 'Editar', obra, () => {
      detalleObra.reset();
      detalleObra.dataset.proyectoId = obra.id;
      detalleObra.elements.nombre.value = obra.nombre;
      detalleObra.elements.estado.value = obra.estado;
      detalleObra.elements.avance.value = obra.avance + ' %';
      for (const nombre of camposFichaProyecto) detalleObra.elements[nombre].value = obra.ficha?.[nombre] ?? '';
      detalleObra.elements.presupuestoContractual.value = obra.ficha?.presupuestoContractual ?? '';
      for (const opcion of detalleObra.elements.estado.options) {
        opcion.disabled = (opcion.value === 'PLANIFICADO' && obra.avance > 0)
          || (opcion.value === 'FINALIZADO' && obra.avance !== 100)
          || (opcion.value === 'EN_EJECUCION' && obra.avance === 100);
      }
      estadoSeguimiento.textContent = '';
      detalleObra.hidden = false;
      edicionObra.showModal();
    }));
    if (puedeEditarObras) {
      const archivo = accionProyecto('lock-keyhole', 'Solicitar archivado de', obra, () => abrirSolicitudArchivo(obra));
      archivo.classList.add('accion-archivo');
      acciones.append(archivo);
    }
  }
  tablaProyectos.hidden = resultados.length === 0;
  estadoDashboard.textContent = resultados.length ? '' : 'No se encontraron proyectos.';
  document.querySelector('#contador-proyectos').textContent = resultados.length
    ? 'Mostrando ' + ((paginaProyectos - 1) * limite + 1) + '–' + Math.min(paginaProyectos * limite, resultados.length)
      + ' de ' + resultados.length + (resultados.length === 1 ? ' proyecto' : ' proyectos')
    : '0 proyectos';
  document.querySelector('#paginas-proyectos').hidden = totalPaginas < 2;
  document.querySelector('#proyectos-pagina').textContent = 'Página ' + paginaProyectos + ' de ' + totalPaginas;
  document.querySelector('#proyectos-anterior').disabled = paginaProyectos === 1;
  document.querySelector('#proyectos-siguiente').disabled = paginaProyectos === totalPaginas;
  window.lucide?.createIcons({ root: cuerpo });
}

function abrirDetalleProyecto(id) {
  if (![...obraSeguimiento.options].some(opcion => opcion.value === String(id))) {
    obraSeguimiento.add(new Option('Obra histórica', id));
  }
  obraSeguimiento.value = id;
  dialogoProyecto.showModal();
  cargarSeguimiento();
}

function accionProyecto(icono, accion, obra, ejecutar) {
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.className = 'secundario';
  boton.setAttribute('aria-label', accion + ' ' + obra.nombre);
  boton.title = boton.getAttribute('aria-label');
  const imagen = document.createElement('i');
  imagen.dataset.lucide = icono;
  imagen.setAttribute('aria-hidden', 'true');
  boton.append(imagen);
  boton.addEventListener('click', ejecutar);
  return boton;
}

function actualizarProyectoCatalogo(obra) {
  obrasRegistradas = [...obrasRegistradas.filter(item => item.id !== obra.id), obra]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es') || a.id - b.id);
  mostrarCatalogoProyectos();
}

document.querySelector('#nuevo-proyecto').addEventListener('click', () => {
  estadoObras.textContent = '';
  dialogoAltaProyecto.showModal();
});
dialogoProyecto.querySelector('a[href="#actividades"]').addEventListener('click', () => dialogoProyecto.close());
for (const [control, evento] of [[buscadorProyecto, 'input'], [filtroProyecto, 'change']]) {
  control.addEventListener(evento, () => {
    paginaProyectos = 1;
    mostrarCatalogoProyectos();
  });
}
for (const [id, delta] of [['proyectos-anterior', -1], ['proyectos-siguiente', 1]]) {
  document.getElementById(id).addEventListener('click', () => {
    paginaProyectos += delta;
    mostrarCatalogoProyectos();
  });
}

function seleccionarObraRegistrada(obra) {
  obraSeguimiento.add(new Option(codigoProyecto(obra.id) + ' · ' + obra.nombre, obra.id));
  obraSeguimiento.value = obra.id;
  actualizarProyectoCatalogo(obra);
  cargarSeguimiento();
}

async function cargarSeguimiento() {
  const id = obraSeguimiento.value;
  const consulta = ++consultaSeguimiento;
  limpiarVistaActividades();
  resumenObra.hidden = true;
  const obraActividades = document.querySelector('#obra-actividades');
  if (!id) {
    obraActividades.textContent = 'Selecciona una obra en Proyectos.';
    return;
  }
  obraActividades.textContent = 'Cargando actividades…';
  estadoDetalleProyecto.textContent = 'Cargando seguimiento…';
  try {
    const ruta = '/api/proyectos/' + id;
    const [obra, actividades] = await Promise.all([datosApi(ruta), datosApi(ruta + '/actividades')]);
    if (consulta !== consultaSeguimiento) return;
    obraActividades.textContent = obra.nombre;
    mostrarVistaActividades(obra, actividades);
    mostrarResumenObra(obra, actividades);
    if (dialogoProyecto.open) cargarRecursosProyecto(ruta, consulta);
    estadoDetalleProyecto.textContent = '';
  } catch (error) {
    if (consulta === consultaSeguimiento) {
      estadoDetalleProyecto.textContent = error.message;
      obraActividades.textContent = error.message;
    }
  }
}

function mostrarResumenObra(obra, actividades) {
  document.querySelector('#titulo-resumen-obra').textContent = codigoProyecto(obra.id) + ' · ' + obra.nombre;
  const estado = document.querySelector('#estado-resumen-proyecto');
  estado.textContent = obra.archivado ? 'Archivado' : estadosProyecto[obra.estado];
  estado.className = 'estado-proyecto estado-' + (obra.archivado ? 'archivado' : obra.estado.toLowerCase());
  const foto = document.querySelector('#foto-resumen-proyecto');
  foto.hidden = !obra.ficha?.foto;
  if (foto.hidden) foto.removeAttribute('src');
  else foto.src = obra.ficha.foto;
  const resumen = document.querySelector('#ficha-resumen-proyecto');
  resumen.replaceChildren();
  if (obra.ficha) {
    const ficha = obra.ficha;
    for (const [etiqueta, valor] of [
      ['Tipo de obra', ficha.tipo], ['Cliente o propietario', ficha.cliente], ['Ubicación', ficha.ubicacion],
      ['Responsable', ficha.responsable], ['Inicio', fechaProyecto(ficha.inicio)], ['Fin estimado', fechaProyecto(ficha.finEstimado)],
      ['Presupuesto contractual inicial', ficha.presupuestoContractual == null ? '—'
        : new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(ficha.presupuestoContractual)],
      ['Descripción', ficha.descripcion]
    ]) {
      const datos = document.createElement('div');
      const titulo = document.createElement('dt');
      titulo.textContent = etiqueta;
      const contenido = document.createElement('dd');
      contenido.textContent = valor;
      datos.append(titulo, contenido);
      resumen.append(datos);
    }
  }
  document.querySelector('#avance-resumen').textContent = obra.avance + ' %';
  document.querySelector('#barra-resumen').value = obra.avance;
  document.querySelector('#total-actividades').textContent = actividades.length;
  document.querySelector('#actividades-completadas').textContent =
    actividades.filter(actividad => actividad.avance === 100).length;
  document.querySelector('#actividades-en-ejecucion').textContent =
    actividades.filter(actividad => actividad.avance > 0 && actividad.avance < 100).length;
  document.querySelector('#actividades-pendientes').textContent =
    actividades.filter(actividad => actividad.avance === 0).length;
  if (obrasRegistradas.some(item => item.id === obra.id && (item.avance !== obra.avance || item.estado !== obra.estado))) {
    actualizarProyectoCatalogo(obra);
  }
  document.querySelector('#valorizaciones-proyecto').hidden = !puedeVerValorizaciones || obra.archivado;

  const filas = document.createDocumentFragment();
  for (const actividad of actividades) {
    const fila = document.createElement('tr');
    const nombre = document.createElement('th');
    nombre.scope = 'row';
    nombre.textContent = actividad.nombre;
    const estado = document.createElement('td');
    estado.textContent = actividad.avance === 100 ? 'Completada'
      : actividad.avance === 0 ? 'Pendiente' : 'En curso';
    const avance = document.createElement('td');
    const indicador = document.createElement('span');
    indicador.className = 'avance-actividad';
    const barra = document.createElement('progress');
    barra.max = 100;
    barra.value = actividad.avance;
    barra.setAttribute('aria-label', 'Avance de ' + actividad.nombre);
    indicador.append(barra, actividad.avance + ' %');
    avance.append(indicador);
    fila.append(nombre, estado, avance);
    filas.append(fila);
  }
  tablaSeguimiento.tBodies[0].replaceChildren(filas);
  tablaSeguimiento.hidden = actividades.length === 0;
  document.querySelector('#resumen-sin-actividades').hidden = actividades.length > 0;
  resumenObra.hidden = false;
  const contenedor = document.querySelector('#grafico-actividades-proyecto');
  graficoProyecto?.destroy();
  graficoProyecto = null;
  contenedor.hidden = !dialogoProyecto.open || !window.Chart || actividades.length < 2;
  if (!contenedor.hidden) {
    const datos = actividades.slice(0, 8);
    graficoProyecto = new Chart(contenedor.querySelector('canvas'), {
      type: 'bar',
      data: {
        labels: datos.map(actividad => actividad.nombre),
        datasets: [{ data: datos.map(actividad => actividad.avance), backgroundColor: '#26815a', borderRadius: 4 }]
      },
      options: {
        indexAxis: 'y', maintainAspectRatio: false, animation: false,
        scales: { x: { min: 0, max: 100, ticks: { callback: valor => valor + '%' } } },
        plugins: { legend: { display: false } }
      }
    });
  }
}

async function cargarRecursosProyecto(ruta, consulta) {
  const lista = document.querySelector('#recursos-proyecto');
  const estado = document.querySelector('#estado-recursos-proyecto');
  lista.replaceChildren();
  estado.textContent = 'Cargando recursos…';
  try {
    const recursos = await datosApi(ruta + '/recursos');
    if (consulta !== consultaSeguimiento) return;
    for (const [clave, etiqueta] of [
      ['movimientos', 'Movimientos de almacén'],
      ['asignacionesPersonal', 'Asignaciones de personal'],
      ['equiposAsignados', 'Equipos asignados']
    ]) {
      const grupo = document.createElement('div');
      const titulo = document.createElement('dt');
      const valor = document.createElement('dd');
      titulo.textContent = etiqueta;
      valor.textContent = recursos[clave];
      grupo.append(titulo, valor);
      lista.append(grupo);
    }
    estado.textContent = '';
  } catch (error) {
    if (consulta === consultaSeguimiento) estado.textContent = error.message;
  }
}

document.querySelector('#valorizaciones-proyecto').addEventListener('click', () => {
  selectorObra.value = obraSeguimiento.value;
  limpiarResultado();
  document.querySelector('[data-fin-vista="valorizaciones"]').click();
  const filtro = document.querySelector('#fin-filtro-obra');
  filtro.value = obraSeguimiento.value;
  filtro.dispatchEvent(new Event('change'));
  dialogoProyecto.close();
});

obraSeguimiento.addEventListener('change', cargarSeguimiento);
detalleObra.addEventListener('submit', async evento => {
  evento.preventDefault();
  if (!puedeEditarObras) return;
  const id = detalleObra.dataset.proyectoId;
  const opcion = Array.from(obraSeguimiento.options).find(item => item.value === id);
  const boton = evento.submitter;
  boton.disabled = true;
  try {
    const anterior = obrasRegistradas.find(obra => String(obra.id) === id);
    const ficha = await datosFichaProyecto(detalleObra, anterior?.ficha);
    const actualizada = await datosApi('/api/proyectos/' + id, 'PUT', {
      nombre: detalleObra.elements.nombre.value, estado: detalleObra.elements.estado.value, ficha
    });
    if (opcion) opcion.textContent = codigoProyecto(actualizada.id) + ' · ' + actualizada.nombre;
    actualizarProyectoCatalogo(actualizada);
    edicionObra.close();
    estadoDashboard.textContent = 'Proyecto actualizado.';
    if (obraSeguimiento.value === id) await cargarSeguimiento();
  } catch (error) {
    estadoSeguimiento.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
});

