const fichaTrabajador = document.querySelector('#ficha-trabajador');
const trabajadorSeleccionado = document.querySelector('#selector-trabajador');
const asignarPersonal = document.querySelector('#asignar-personal');
const estadoPersonal = document.querySelector('#estado-personal');
const fichaEquipo = document.querySelector('#ficha-equipo');
const equipoSeleccionado = document.querySelector('#selector-equipo');
const estadoMaquinaria = document.querySelector('#estado-maquinaria');
let trabajadores = [];
let equipos = [];

function opcionesCatalogo(selector, registros, nombre, seleccionado = selector.value) {
  selector.options.length = 1;
  for (const registro of registros) selector.add(new Option(nombre(registro), registro.id));
  selector.value = seleccionado;
}

function nombreCompleto(trabajador) {
  return trabajador.nombres + ' ' + trabajador.apellidos;
}

async function actualizarPersonal(seleccion) {
  const [fichas, asignaciones] = await Promise.all([
    datosApi('/api/personal'), datosApi('/api/personal/asignaciones')
  ]);
  trabajadores = fichas;
  opcionesCatalogo(trabajadorSeleccionado, trabajadores, nombreCompleto, seleccion);
  opcionesCatalogo(asignarPersonal.elements.trabajadorId, trabajadores.filter(ficha => ficha.activo), nombreCompleto);
  const lista = document.createElement('ul');
  for (const asignacion of asignaciones) {
    const fila = document.createElement('li');
    const persona = trabajadores.find(trabajador => trabajador.id === asignacion.trabajadorId);
    const obra = Array.from(asignarPersonal.elements.proyectoId.options)
      .find(opcion => opcion.value === String(asignacion.proyectoId));
    fila.textContent = [persona ? nombreCompleto(persona) : 'Trabajador #' + asignacion.trabajadorId,
      obra?.textContent || 'Obra #' + asignacion.proyectoId,
      asignacion.actividadId ? 'Actividad #' + asignacion.actividadId : 'Obra completa'].join(' · ');
    lista.append(fila);
  }
  document.querySelector('#asignaciones-personal').replaceChildren(asignaciones.length ? lista : 'Aún no hay asignaciones.');
}

async function prepararPersonal(rol) {
  asignarPersonal.hidden = rol === 'REVISION';
  fichaTrabajador.hidden = rol !== 'PERSONAL';
  trabajadorSeleccionado.closest('label').hidden = rol !== 'PERSONAL';
  opcionesCatalogo(asignarPersonal.elements.proyectoId, await datosApi('/api/proyectos'), obra => obra.nombre);
  await actualizarPersonal();
}

trabajadorSeleccionado.addEventListener('change', () => {
  fichaTrabajador.reset();
  const ficha = trabajadores.find(item => String(item.id) === trabajadorSeleccionado.value);
  if (ficha) for (const campo of ['nombres', 'apellidos', 'dni', 'cargo', 'activo']) {
    fichaTrabajador.elements[campo].value = ficha[campo];
  }
});

asignarPersonal.elements.proyectoId.addEventListener('change', async () => {
  const obra = asignarPersonal.elements.proyectoId.value;
  const actividades = asignarPersonal.elements.actividadId;
  actividades.options.length = 1;
  try {
    const filas = obra ? await datosApi('/api/proyectos/' + obra + '/actividades') : [];
    if (asignarPersonal.elements.proyectoId.value === obra) {
      opcionesCatalogo(actividades, filas, item => item.nombre, '');
    }
  } catch (error) {
    estadoPersonal.textContent = error.message;
  }
});

async function guardarRecurso(evento, estado, operacion, mensaje) {
  evento.preventDefault();
  const boton = evento.submitter;
  boton.disabled = true;
  try {
    await operacion();
    estado.textContent = mensaje;
  } catch (error) {
    estado.textContent = error.message;
  } finally {
    boton.disabled = false;
  }
}

fichaTrabajador.addEventListener('submit', evento => guardarRecurso(evento, estadoPersonal, async () => {
  const id = trabajadorSeleccionado.value;
  const datos = Object.fromEntries(new FormData(fichaTrabajador));
  const guardado = await datosApi(id ? '/api/personal/' + id : '/api/personal', id ? 'PUT' : 'POST',
    { ...datos, activo: datos.activo === 'true' });
  await actualizarPersonal(String(guardado.id));
}, 'Ficha guardada.'));

asignarPersonal.addEventListener('submit', evento => guardarRecurso(evento, estadoPersonal, async () => {
  const datos = Object.fromEntries(new FormData(asignarPersonal));
  await datosApi('/api/personal/asignaciones', 'POST', { ...datos, actividadId: datos.actividadId || null });
  await actualizarPersonal();
}, 'Asignación registrada.'));

async function actualizarEquipos(seleccion) {
  equipos = await datosApi('/api/equipos');
  opcionesCatalogo(equipoSeleccionado, equipos, equipo => equipo.nombre + ' · ' + equipo.estado.toLowerCase().replaceAll('_', ' '),
    seleccion);
}

async function prepararMaquinaria(rol) {
  if (rol === 'REVISION') {
    equipoSeleccionado.options[0].textContent = 'Selecciona un equipo';
    fichaEquipo.elements.nombre.readOnly = true;
    fichaEquipo.elements.estado.disabled = true;
    fichaEquipo.querySelector('button').hidden = true;
    fichaEquipo.hidden = true;
  }
  opcionesCatalogo(fichaEquipo.elements.proyectoId, await datosApi('/api/proyectos'), obra => obra.nombre);
  await actualizarEquipos();
}

function actualizarAsignacionEquipo() {
  const asignada = fichaEquipo.elements.estado.value === 'ASIGNADA';
  const obra = fichaEquipo.elements.proyectoId;
  obra.disabled = !asignada || soloRevision;
  obra.required = asignada;
  if (!asignada) obra.value = '';
}

fichaEquipo.elements.estado.addEventListener('change', actualizarAsignacionEquipo);
equipoSeleccionado.addEventListener('change', () => {
  fichaEquipo.reset();
  const equipo = equipos.find(item => String(item.id) === equipoSeleccionado.value);
  if (soloRevision) fichaEquipo.hidden = !equipo;
  if (equipo) {
    fichaEquipo.elements.nombre.value = equipo.nombre;
    fichaEquipo.elements.estado.value = equipo.estado;
    fichaEquipo.elements.proyectoId.value = equipo.proyectoId ?? '';
  }
  actualizarAsignacionEquipo();
});

fichaEquipo.addEventListener('submit', evento => guardarRecurso(evento, estadoMaquinaria, async () => {
  const id = equipoSeleccionado.value;
  const datos = Object.fromEntries(new FormData(fichaEquipo));
  const equipo = await datosApi(id ? '/api/equipos/' + id : '/api/equipos', id ? 'PUT' : 'POST',
    { ...datos, proyectoId: datos.proyectoId || null });
  await actualizarEquipos(String(equipo.id));
}, 'Equipo guardado.'));
