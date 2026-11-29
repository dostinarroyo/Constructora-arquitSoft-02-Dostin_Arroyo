function opcionesCatalogo(selector, registros, nombre, seleccionado = selector.value) {
  selector.options.length = 1;
  for (const registro of registros) selector.add(new Option(nombre(registro), registro.id));
  selector.value = seleccionado;
}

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
