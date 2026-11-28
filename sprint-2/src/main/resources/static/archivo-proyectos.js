const rutaArchivo = '/api/proyectos/archivo';
const dialogoArchivo = document.querySelector('#dialogo-archivo');
const historialArchivo = document.querySelector('#panel-historial-archivo');
const pestanaArchivo = document.querySelector('#historial-archivo');
const pestanaCatalogo = document.querySelector('#mostrar-catalogo-proyectos');
const tablaArchivo = document.querySelector('#tabla-archivo');
const formularioSolicitudArchivo = document.querySelector('#solicitar-archivo');
const formularioResolucionArchivo = document.querySelector('#resolver-archivo');
const estadoArchivo = document.querySelector('#estado-archivo');
const estadoHistorialArchivo = document.querySelector('#estado-historial-archivo');
const fechasArchivo = new Intl.DateTimeFormat('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
const etiquetasDependencias = {
  actividades: 'Actividades', actividadesPendientes: 'Actividades sin completar',
  movimientos: 'Movimientos de almacén', asignacionesPersonal: 'Asignaciones de personal',
  equiposAsignados: 'Equipos asignados', gastos: 'Gastos', presupuestos: 'Presupuestos', valorizaciones: 'Valorizaciones'
};
let gestionaArchivo = false;
let proyectoArchivoActual;
let solicitudArchivoActual;
let consultaArchivo = 0;
let guardandoArchivo = false;

function prepararArchivoProyectos(rol) {
  gestionaArchivo = rol === 'GERENCIA';
  pestanaArchivo.hidden = !(gestionaArchivo || rol === 'PROYECTOS');
}

function botonHistorialArchivo(etiqueta, accion) {
  const boton = document.createElement('button');
  boton.className = 'secundario';
  boton.type = 'button';
  boton.textContent = etiqueta;
  boton.addEventListener('click', accion);
  return boton;
}

async function cargarHistorialArchivo() {
  estadoHistorialArchivo.textContent = 'Cargando solicitudes…';
  tablaArchivo.hidden = true;
  try {
    const datos = await datosApi(rutaArchivo + '/solicitudes');
    const cuerpo = tablaArchivo.tBodies[0];
    cuerpo.replaceChildren();
    for (const solicitud of datos) {
      const fila = cuerpo.insertRow();
      for (const valor of [
        solicitud.proyecto, solicitud.solicitante, fechasArchivo.format(new Date(solicitud.fechaSolicitud)),
        solicitud.motivo, solicitud.estado, solicitud.autorizador ?? '—',
        solicitud.fechaResolucion ? fechasArchivo.format(new Date(solicitud.fechaResolucion)) : '—',
        solicitud.observaciones ?? '—'
      ]) fila.insertCell().textContent = valor;
      const acciones = fila.insertCell();
      acciones.append(botonHistorialArchivo('Ver obra', () => abrirDetalleProyecto(solicitud.proyectoId)));
      if (gestionaArchivo && solicitud.estado === 'PENDIENTE') {
        acciones.append(botonHistorialArchivo('Resolver', () => abrirSolicitudArchivo({
          id: solicitud.proyectoId, nombre: solicitud.proyecto
        }, solicitud)));
      }
    }
    tablaArchivo.hidden = !datos.length;
    estadoHistorialArchivo.textContent = datos.length ? '' : 'Aún no hay solicitudes.';
  } catch (error) {
    estadoHistorialArchivo.textContent = error.message;
  }
}

function mostrarVistaArchivo(archivo) {
  pestanaArchivo.setAttribute('aria-pressed', archivo);
  pestanaCatalogo.setAttribute('aria-pressed', !archivo);
  historialArchivo.hidden = !archivo;
  document.querySelector('#listado-proyectos').hidden = archivo;
  if (archivo) cargarHistorialArchivo();
}

pestanaArchivo.addEventListener('click', () => mostrarVistaArchivo(true));
pestanaCatalogo.addEventListener('click', () => mostrarVistaArchivo(false));

function habilitarArchivo(formulario, habilitado) {
  formulario.querySelectorAll('button[type="submit"]').forEach(boton => { boton.disabled = !habilitado; });
}

async function abrirSolicitudArchivo(obra, solicitud = null) {
  const consulta = ++consultaArchivo;
  proyectoArchivoActual = obra;
  solicitudArchivoActual = solicitud;
  const formulario = solicitud ? formularioResolucionArchivo : formularioSolicitudArchivo;
  formularioSolicitudArchivo.hidden = Boolean(solicitud);
  formularioResolucionArchivo.hidden = !solicitud;
  formulario.reset();
  habilitarArchivo(formulario, false);
  document.querySelector('#titulo-archivo').textContent = solicitud ? 'Resolver solicitud' : 'Solicitar archivado';
  document.querySelector('#obra-archivo').textContent = obra.nombre;
  estadoArchivo.textContent = 'Consultando registros asociados…';
  const resumen = document.querySelector('#dependencias-archivo');
  resumen.replaceChildren();
  dialogoArchivo.showModal();
  try {
    const dependencias = await datosApi(rutaArchivo + '/obras/' + obra.id + '/dependencias');
    if (consulta !== consultaArchivo || !dialogoArchivo.open) return;
    for (const [clave, etiqueta] of Object.entries(etiquetasDependencias)) {
      const item = document.createElement('div');
      const titulo = document.createElement('dt');
      const cantidad = document.createElement('dd');
      titulo.textContent = etiqueta;
      cantidad.textContent = dependencias[clave];
      item.append(titulo, cantidad);
      resumen.append(item);
    }
    estadoArchivo.textContent = dependencias.actividadesPendientes || dependencias.equiposAsignados
      ? 'La aprobación requiere completar las actividades y liberar la maquinaria asignada.' : '';
    habilitarArchivo(formulario, true);
  } catch (error) {
    if (consulta === consultaArchivo) estadoArchivo.textContent = error.message;
  }
}

dialogoArchivo.addEventListener('cancel', evento => {
  if (guardandoArchivo) evento.preventDefault();
});

for (const formulario of [formularioSolicitudArchivo, formularioResolucionArchivo]) {
  formulario.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (guardandoArchivo || evento.submitter.disabled) return;
    const resolviendo = formulario === formularioResolucionArchivo;
    const datos = Object.fromEntries(new FormData(formulario));
    const decision = resolviendo ? evento.submitter.value : null;
    const obra = proyectoArchivoActual;
    const cancelar = dialogoArchivo.querySelector('.cerrar-dialogo button');
    cancelar.disabled = true;
    guardandoArchivo = true;
    habilitarArchivo(formulario, false);
    try {
      if (resolviendo) {
        await datosApi(rutaArchivo + '/solicitudes/' + solicitudArchivoActual.id, 'PUT', { ...datos, decision });
        if (decision === 'APROBADA') {
          obrasRegistradas = obrasRegistradas.filter(proyecto => proyecto.id !== obra.id);
          mostrarCatalogoProyectos();
          const opcion = [...obraSeguimiento.options].find(item => item.value === String(obra.id));
          if (opcion) {
            const estabaSeleccionada = opcion.selected;
            opcion.remove();
            if (estabaSeleccionada) {
              obraSeguimiento.selectedIndex = Math.min(1, obraSeguimiento.options.length - 1);
              cargarSeguimiento();
            }
          }
        }
        await cargarHistorialArchivo();
        estadoHistorialArchivo.textContent = decision === 'APROBADA'
          ? 'Archivado aprobado.' : 'Solicitud rechazada.';
      } else {
        await datosApi(rutaArchivo + '/solicitudes', 'POST', { ...datos, proyectoId: obra.id });
        estadoDashboard.textContent = 'Solicitud de archivado enviada a Gerencia.';
      }
      dialogoArchivo.close();
    } catch (error) {
      estadoArchivo.textContent = error.message;
    } finally {
      cancelar.disabled = false;
      guardandoArchivo = false;
      habilitarArchivo(formulario, true);
    }
  });
}
