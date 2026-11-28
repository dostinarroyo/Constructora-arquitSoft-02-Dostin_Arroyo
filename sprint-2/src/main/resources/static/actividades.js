const panelActividades = document.querySelector('#actividades');
const nodoActividad = id => document.getElementById(id);
const dialogoActividad = nodoActividad('dialogo-actividad');
const fichaActividad = nodoActividad('alta-actividad');
const avanceActividad = nodoActividad('registrar-avance-actividad');
const archivoActividad = nodoActividad('resolver-archivo-actividad');
const buscarActividad = nodoActividad('buscar-actividad');
const filtroActividad = nodoActividad('filtrar-actividad');
const vistasActividad = panelActividades.querySelectorAll('[data-vista-actividad]');
const etiquetasEventoActividad = { ALTA: 'Alta', EDICION: 'Edición', AVANCE: 'Avance', CORRECCION: 'Corrección', ARCHIVO: 'Archivo' };
const fechaHoraActividad = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
const diaActividad = 86400000;
let rolActividad;
let obraActividadesActual;
let actividadesActuales = [];
let eventosActividades = [];
let paginaActividad = 1;
let contextoActividad;
let consultaHistorialActividad = 0;

function configurarActividades(rol) {
  rolActividad = rol;
}

function hoyActividad() {
  const partes = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima', dateStyle: 'short' });
  return partes.format(new Date());
}

function codigoActividad(id) {
  return 'ACT-' + String(id).padStart(3, '0');
}

function estadoOperativoActividad(actividad) {
  if (actividad.avance === 100) return 'Completada';
  return actividad.avance > 0 || actividad.ficha?.iniciada ? 'En ejecución' : 'Pendiente';
}

function estadoActividad(actividad) {
  return actividad.avance < 100 && actividad.ficha?.fin < hoyActividad()
    ? 'Atrasada' : estadoOperativoActividad(actividad);
}

function limpiarVistaActividades() {
  consultaHistorialActividad++;
  obraActividadesActual = null;
  actividadesActuales = [];
  eventosActividades = [];
  nodoActividad('nueva-actividad').hidden = true;
  nodoActividad('detalle-obra-actividad').hidden = true;
  for (const id of ['estado-obra-actividad', 'responsable-obra-actividad', 'avance-obra-actividad']) {
    nodoActividad(id).textContent = '—';
  }
  nodoActividad('barra-obra-actividad').value = 0;
  renderizarActividades();
}

function mostrarVistaActividades(obra, actividades) {
  obraActividadesActual = obra;
  actividadesActuales = actividades;
  nodoActividad('nueva-actividad').hidden = rolActividad !== 'PROYECTOS' || obra.archivado;
  nodoActividad('detalle-obra-actividad').hidden = false;
  const estado = nodoActividad('estado-obra-actividad');
  estado.textContent = obra.archivado ? 'Archivado' : estadosProyecto[obra.estado];
  estado.className = 'estado-proyecto estado-' + (obra.archivado ? 'archivado' : obra.estado.toLowerCase());
  nodoActividad('responsable-obra-actividad').textContent = obra.ficha?.responsable || 'Responsable sin registrar';
  nodoActividad('avance-obra-actividad').textContent = obra.avance + ' %';
  nodoActividad('barra-obra-actividad').value = obra.avance;
  renderizarActividades();
  cargarHistorialActividades(obra.id);
}

function rutaActividades(id) {
  return '/api/proyectos/' + id + '/actividades';
}

async function cargarHistorialActividades(obra) {
  const consulta = ++consultaHistorialActividad;
  try {
    const eventos = await datosApi(rutaActividades(obra) + '/historial');
    if (consulta !== consultaHistorialActividad) return;
    eventosActividades = eventos;
    mostrarHistorialActividades();
  } catch (error) {
    if (consulta === consultaHistorialActividad) nodoActividad('estado-actividades').textContent = error.message;
  }
}

function progresoActividad(actividad) {
  const grupo = document.createElement('span');
  grupo.className = 'avance-catalogo';
  const barra = document.createElement('progress');
  barra.max = 100;
  barra.value = actividad.avance;
  barra.setAttribute('aria-label', 'Avance de ' + actividad.nombre);
  grupo.append(actividad.avance + ' %', barra);
  return grupo;
}

function etiquetaEstadoActividad(actividad) {
  const etiqueta = document.createElement('span');
  const estado = estadoActividad(actividad);
  const estilos = { Pendiente: 'pendiente', 'En ejecución': 'ejecucion', Completada: 'completada', Atrasada: 'atrasada' };
  etiqueta.className = 'estado-proyecto actividad-' + estilos[estado];
  etiqueta.textContent = estado;
  return etiqueta;
}

function renderizarActividades() {
  nodoActividad('kpi-actividad-total').textContent = actividadesActuales.length;
  for (const [id, estado] of [['pendiente', 'Pendiente'], ['ejecucion', 'En ejecución'], ['completada', 'Completada']]) {
    nodoActividad('kpi-actividad-' + id).textContent = actividadesActuales.filter(a => estadoOperativoActividad(a) === estado).length;
  }
  mostrarTablaActividades();
  mostrarCronogramaActividades();
  mostrarHistorialActividades();
  const seguimiento = nodoActividad('actividad-seguimiento');
  seguimiento.replaceChildren();
  for (const actividad of actividadesActuales) {
    const fila = document.createElement('li');
    fila.append(actividad.nombre, progresoActividad(actividad));
    if (rolActividad === 'PROYECTOS' && !obraActividadesActual.archivado) {
      fila.append(accionProyecto('clipboard-pen-line', 'Registrar avance de', actividad, () => abrirAccionActividad('avance', actividad)));
    }
    seguimiento.append(fila);
  }
}

function mostrarTablaActividades() {
  const texto = buscarActividad.value.trim().toLocaleLowerCase('es');
  const resultados = actividadesActuales.filter(actividad =>
    (!filtroActividad.value || estadoActividad(actividad) === filtroActividad.value)
    && (actividad.nombre.toLocaleLowerCase('es').includes(texto) || codigoActividad(actividad.id).toLowerCase().includes(texto)));
  const limite = 8;
  const paginas = Math.max(1, Math.ceil(resultados.length / limite));
  paginaActividad = Math.min(paginaActividad, paginas);
  const desde = (paginaActividad - 1) * limite;
  const cuerpo = nodoActividad('lista-actividades').querySelector('tbody');
  cuerpo.replaceChildren();
  for (const actividad of resultados.slice(desde, desde + limite)) {
    const fila = cuerpo.insertRow();
    fila.insertCell().textContent = codigoActividad(actividad.id);
    fila.insertCell().textContent = actividad.nombre;
    fila.insertCell().append(etiquetaEstadoActividad(actividad));
    fila.insertCell().append(progresoActividad(actividad));
    fila.insertCell().textContent = fechaProyecto(actividad.ficha?.inicio);
    fila.insertCell().textContent = fechaProyecto(actividad.ficha?.fin);
    fila.insertCell().textContent = actividad.ficha?.responsable || '—';
    const acciones = fila.insertCell();
    acciones.className = 'acciones-proyecto';
    const opciones = [['eye', 'Ver', 'detalle']];
    if (rolActividad === 'PROYECTOS' && !obraActividadesActual.archivado) {
      opciones.push(['pencil', 'Editar', 'editar'], ['clipboard-pen-line', 'Registrar avance de', 'avance']);
      if (actividad.archivo !== 'PENDIENTE') opciones.push(['lock-keyhole', 'Solicitar archivo de', 'solicitar']);
    }
    if (rolActividad === 'GERENCIA' && !obraActividadesActual.archivado && actividad.archivo === 'PENDIENTE') {
      opciones.push(['shield-check', 'Resolver el archivo de', 'resolver']);
    }
    for (const [icono, nombre, modo] of opciones) {
      const boton = accionProyecto(icono, nombre, actividad, () => abrirAccionActividad(modo, actividad));
      if (modo === 'solicitar') boton.classList.add('accion-archivo');
      acciones.append(boton);
    }
  }
  nodoActividad('contador-actividades').textContent = resultados.length
    ? 'Mostrando ' + (desde + 1) + '–' + Math.min(desde + limite, resultados.length) + ' de ' + resultados.length
    : 'Sin actividades para mostrar';
  nodoActividad('paginacion-actividades').hidden = paginas === 1;
  nodoActividad('pagina-actividades').textContent = 'Página ' + paginaActividad + ' de ' + paginas;
  nodoActividad('actividad-anterior').disabled = paginaActividad === 1;
  nodoActividad('actividad-siguiente').disabled = paginaActividad === paginas;
  window.lucide?.createIcons({ root: panelActividades });
}

function mostrarHistorialActividades() {
  const recientes = nodoActividad('actividad-recientes');
  const urgentes = nodoActividad('actividad-urgentes');
  recientes.replaceChildren();
  urgentes.replaceChildren();
  const avances = eventosActividades.filter(evento => ['AVANCE', 'CORRECCION'].includes(evento.operacion));
  for (const evento of avances.slice(0, 3)) {
    const fila = document.createElement('li');
    const titulo = document.createElement('strong');
    titulo.textContent = evento.actividad + ' · ' + evento.anterior + ' % → ' + evento.actualizado + ' %';
    const autor = document.createElement('small');
    autor.textContent = evento.actor + ' · ' + fechaHoraActividad.format(new Date(evento.fechaRegistro));
    fila.append(titulo, autor);
    recientes.append(fila);
  }
  if (!recientes.childElementCount) recientes.textContent = 'Aún no hay registros de avance.';
  for (const actividad of actividadesActuales.filter(a => a.ficha?.fin && a.avance < 100)
    .sort((a, b) => a.ficha.fin.localeCompare(b.ficha.fin)).slice(0, 3)) {
    const fila = document.createElement('li');
    fila.textContent = actividad.nombre + ' · ' + fechaProyecto(actividad.ficha.fin);
    fila.append(etiquetaEstadoActividad(actividad));
    urgentes.append(fila);
  }
  if (!urgentes.childElementCount) urgentes.textContent = 'Sin vencimientos pendientes.';
  const contenedor = nodoActividad('historial-actividades');
  contenedor.replaceChildren();
  if (!eventosActividades.length) {
    contenedor.textContent = 'Aún no hay movimientos registrados.';
    return;
  }
  const tabla = document.createElement('table');
  const cabecera = tabla.createTHead().insertRow();
  for (const etiqueta of ['Registro', 'Actividad', 'Usuario', 'Operación', 'Anterior', 'Actualizado', 'Trabajos y observaciones']) {
    const celda = document.createElement('th');
    celda.scope = 'col';
    celda.textContent = etiqueta;
    cabecera.append(celda);
  }
  const cuerpo = tabla.createTBody();
  for (const evento of eventosActividades) {
    const fila = cuerpo.insertRow();
    const esAvance = ['AVANCE', 'CORRECCION'].includes(evento.operacion);
    for (const valor of [fechaHoraActividad.format(new Date(evento.fechaRegistro)), evento.actividad, evento.actor,
      etiquetasEventoActividad[evento.operacion], esAvance ? evento.anterior + ' %' : evento.anterior,
      esAvance ? evento.actualizado + ' %' : evento.actualizado]) fila.insertCell().textContent = valor ?? '—';
    const detalle = fila.insertCell();
    detalle.textContent = [evento.fechaAvance && fechaProyecto(evento.fechaAvance), evento.descripcion,
      evento.observaciones, evento.metrado != null && 'Metrado acumulado: ' + evento.metrado].filter(Boolean).join(' · ') || '—';
    if (evento.evidencia) {
      const foto = document.createElement('img');
      foto.className = 'evidencia-actividad';
      foto.loading = 'lazy';
      foto.src = evento.evidencia;
      foto.alt = 'Evidencia fotográfica de ' + evento.actividad;
      detalle.append(foto);
    }
  }
  contenedor.append(tabla);
}

function mostrarCronogramaActividades() {
  const contenedor = nodoActividad('gantt-actividades');
  contenedor.replaceChildren();
  const programadas = actividadesActuales.filter(a => a.ficha?.inicio);
  if (!programadas.length) {
    contenedor.textContent = 'Las actividades con fechas programadas aparecerán aquí.';
    return;
  }
  const fecha = iso => new Date(iso + 'T00:00:00Z');
  const hoy = fecha(hoyActividad()).getTime();
  const semanas = nodoActividad('escala-actividad').value === 'semana';
  const inicio = fecha(programadas.map(a => a.ficha.inicio).sort()[0]);
  const fin = fecha(programadas.map(a => a.ficha.fin).sort().at(-1)).getTime() + diaActividad;
  if (semanas) inicio.setUTCDate(inicio.getUTCDate() - (inicio.getUTCDay() + 6) % 7);
  else inicio.setUTCDate(1);
  const limite = new Date(inicio);
  const periodos = [];
  const formato = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'UTC', month: 'short', ...(semanas ? { day: 'numeric' } : { year: 'numeric' })
  });
  while (limite.getTime() < fin && periodos.length < 520) {
    periodos.push({ fecha: limite.getTime(), nombre: formato.format(limite) });
    if (semanas) limite.setUTCDate(limite.getUTCDate() + 7);
    else limite.setUTCMonth(limite.getUTCMonth() + 1);
  }
  const dias = limite - inicio;
  const porcentaje = valor => Math.max(0, Math.min(100, (valor - inicio) * 100 / dias));
  const grafico = document.createElement('div');
  grafico.className = 'gantt-actividades';
  grafico.style.minWidth = Math.max(460, 155 + periodos.length * 69) + 'px';
  const encabezado = document.createElement('div');
  encabezado.className = 'gantt-fila';
  const titulo = document.createElement('strong');
  titulo.textContent = 'Actividad';
  const escala = document.createElement('div');
  escala.className = 'gantt-escala';
  for (const periodo of periodos) {
    const etiqueta = document.createElement('span');
    etiqueta.textContent = periodo.nombre;
    etiqueta.style.left = porcentaje(periodo.fecha) + '%';
    escala.append(etiqueta);
  }
  encabezado.append(titulo, escala);
  grafico.append(encabezado);
  for (const actividad of programadas) {
    const fila = document.createElement('div');
    fila.className = 'gantt-fila';
    const nombre = document.createElement('strong');
    nombre.textContent = actividad.nombre;
    const pista = document.createElement('div');
    pista.className = 'gantt-pista';
    for (const periodo of periodos) {
      const marca = document.createElement('span');
      marca.className = 'gantt-marca';
      marca.style.left = porcentaje(periodo.fecha) + '%';
      pista.append(marca);
    }
    const inicioTarea = fecha(actividad.ficha.inicio).getTime();
    const finTarea = fecha(actividad.ficha.fin).getTime() + diaActividad;
    const barra = etiquetaEstadoActividad(actividad);
    barra.classList.add('gantt-barra');
    barra.style.left = porcentaje(inicioTarea) + '%';
    barra.style.width = porcentaje(finTarea) - porcentaje(inicioTarea) + '%';
    barra.textContent = actividad.avance + ' %';
    barra.title = [actividad.nombre, fechaProyecto(actividad.ficha.inicio), fechaProyecto(actividad.ficha.fin),
      (finTarea - inicioTarea) / diaActividad + ' días', estadoActividad(actividad), barra.textContent].join(' · ');
    barra.setAttribute('aria-label', barra.title);
    pista.append(barra);
    if (hoy >= inicio && hoy < limite) {
      const linea = document.createElement('span');
      linea.className = 'gantt-marca gantt-hoy';
      linea.style.left = porcentaje(hoy) + '%';
      linea.title = 'Hoy';
      pista.append(linea);
    }
    fila.append(nombre, pista);
    grafico.append(fila);
  }
  const leyenda = document.createElement('p');
  leyenda.textContent = 'Hoy: ' + fechaProyecto(hoyActividad()) + (hoy < inicio || hoy >= limite ? ' · Fuera del período visible' : '');
  if (programadas.length < actividadesActuales.length) leyenda.textContent += ' · ' + (actividadesActuales.length - programadas.length) + ' sin fechas';
  contenedor.append(leyenda, grafico);
}

function abrirAccionActividad(modo, actividad) {
  if (!obraActividadesActual) return;
  contextoActividad = { modo, actividad, obra: obraActividadesActual.id };
  const titulos = { nueva: 'Nueva actividad', editar: 'Editar actividad', detalle: 'Detalle de actividad',
    avance: 'Registrar avance', solicitar: 'Solicitar archivado', resolver: 'Resolver solicitud de archivado' };
  nodoActividad('titulo-accion-actividad').textContent = titulos[modo];
  nodoActividad('contexto-accion-actividad').textContent = obraActividadesActual.nombre + (actividad
    ? ' · ' + codigoActividad(actividad.id) + ' · ' + actividad.nombre + ' · ' + actividad.avance + ' %'
    : ' · El código se asigna al guardar.');
  nodoActividad('estado-accion-actividad').textContent = '';
  const resumen = nodoActividad('ficha-detalle-actividad');
  resumen.replaceChildren();
  nodoActividad('recursos-actividad').hidden = modo !== 'detalle';
  fichaActividad.hidden = !['nueva', 'editar'].includes(modo);
  avanceActividad.hidden = modo !== 'avance';
  archivoActividad.hidden = !['solicitar', 'resolver'].includes(modo);
  for (const form of [fichaActividad, avanceActividad, archivoActividad]) form.reset();
  if (modo === 'editar') {
    fichaActividad.elements.nombre.value = actividad.nombre;
    if (actividad.ficha) for (const [campo, valor] of Object.entries(actividad.ficha)) {
      fichaActividad.elements[campo].value = valor ?? '';
    }
  }
  if (modo === 'avance') {
    avanceActividad.elements.fecha.value = hoyActividad();
    avanceActividad.elements.fecha.max = hoyActividad();
    avanceActividad.elements.avance.value = actividad.avance;
    avanceActividad.querySelector('[data-metrado-actividad]').hidden = !actividad.ficha?.partida;
  }
  if (modo === 'detalle') {
    const ficha = actividad.ficha;
    const datos = [['Estado', estadoActividad(actividad)], ['Responsable', ficha?.responsable], ['Inicio', fechaProyecto(ficha?.inicio)],
      ['Fin programado', fechaProyecto(ficha?.fin)], ['Descripción', ficha?.descripcion], ['Partida', ficha?.partida],
      ['Unidad', ficha?.unidad], ['Metrado programado', ficha?.metradoProgramado], ['Solicitud de archivo', actividad.archivo]];
    for (const [campo, valor] of datos) {
      const grupo = document.createElement('div');
      const titulo = document.createElement('dt');
      titulo.textContent = campo;
      const dato = document.createElement('dd');
      dato.textContent = valor ?? '—';
      grupo.append(titulo, dato);
      resumen.append(grupo);
    }
  }
  if (modo === 'resolver') {
    const solicitud = eventosActividades.find(item => item.actividadId === actividad.id && item.actualizado === 'PENDIENTE');
    if (solicitud) resumen.textContent = solicitud.actor + ' · ' + solicitud.observaciones;
  }
  for (const boton of archivoActividad.querySelectorAll('button[type="submit"]')) {
    boton.hidden = (modo === 'solicitar') !== (boton.value === 'PENDIENTE');
  }
  dialogoActividad.showModal();
}

async function evidenciaActividad(archivo) {
  if (!archivo) return null;
  if (archivo.size > 256000 || !['image/jpeg', 'image/webp'].includes(archivo.type)) {
    throw new Error('Adjunta una fotografía JPEG o WebP de hasta 250 KB.');
  }
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => resolver(lector.result);
    lector.onerror = () => rechazar(new Error('No se pudo leer la fotografía.'));
    lector.readAsDataURL(archivo);
  });
}

for (const formularioActividad of [fichaActividad, avanceActividad, archivoActividad]) {
  formularioActividad.addEventListener('submit', async evento => {
    evento.preventDefault();
    const boton = evento.submitter;
    const { modo, actividad, obra } = contextoActividad;
    const ruta = rutaActividades(obra) + (actividad ? '/' + actividad.id : '');
    const datos = Object.fromEntries(new FormData(formularioActividad));
    const botones = dialogoActividad.querySelectorAll('button');
    botones.forEach(control => { control.disabled = true; });
    try {
      if (formularioActividad === fichaActividad) {
        const { nombre, ...ficha } = datos;
        ficha.iniciada = ficha.iniciada === 'true';
        ficha.metradoProgramado = ficha.metradoProgramado ? Number(ficha.metradoProgramado) : null;
        await datosApi(ruta, modo === 'nueva' ? 'POST' : 'PUT', { nombre, ficha });
      } else if (formularioActividad === avanceActividad) {
        datos.avance = Number(datos.avance);
        datos.metrado = datos.metrado ? Number(datos.metrado) : null;
        datos.evidencia = await evidenciaActividad(avanceActividad.elements.evidencia.files[0]);
        await datosApi(ruta + '/avance', 'PUT', datos);
      } else {
        await datosApi(ruta + '/archivo', modo === 'solicitar' ? 'POST' : 'PUT',
          { observaciones: datos.observaciones, decision: boton.value });
      }
      dialogoActividad.close();
      nodoActividad('estado-actividades').textContent = modo === 'solicitar' ? 'Solicitud registrada.' : 'Cambios guardados.';
      if (obraSeguimiento.value === String(obra)) await cargarSeguimiento();
    } catch (error) {
      nodoActividad('estado-accion-actividad').textContent = error.message;
    } finally {
      botones.forEach(control => { control.disabled = false; });
    }
  });
}

function seleccionarVistaActividad(id) {
  for (const boton of vistasActividad) {
    const activa = boton.dataset.vistaActividad === id;
    boton.setAttribute('aria-pressed', activa);
    nodoActividad(boton.dataset.vistaActividad).hidden = !activa;
  }
}

for (const boton of vistasActividad) boton.addEventListener('click', () => seleccionarVistaActividad(boton.dataset.vistaActividad));
nodoActividad('abrir-historial-actividad').addEventListener('click', () => seleccionarVistaActividad('actividades-historial'));
nodoActividad('nueva-actividad').addEventListener('click', () => abrirAccionActividad('nueva'));
nodoActividad('detalle-obra-actividad').addEventListener('click', () => abrirDetalleProyecto(obraActividadesActual.id));
nodoActividad('recursos-actividad').addEventListener('click', () => {
  dialogoActividad.close();
  abrirDetalleProyecto(contextoActividad.obra);
});
nodoActividad('escala-actividad').addEventListener('change', mostrarCronogramaActividades);
obraSeguimiento.addEventListener('change', () => {
  paginaActividad = 1;
  buscarActividad.value = '';
  filtroActividad.value = '';
  nodoActividad('estado-actividades').textContent = '';
});
for (const [control, evento] of [[buscarActividad, 'input'], [filtroActividad, 'change']]) {
  control.addEventListener(evento, () => {
    paginaActividad = 1;
    mostrarTablaActividades();
  });
}
for (const [id, incremento] of [['actividad-anterior', -1], ['actividad-siguiente', 1]]) {
  nodoActividad(id).addEventListener('click', () => {
    paginaActividad += incremento;
    mostrarTablaActividades();
  });
}
