const inicio = document.querySelector('#inicio-sesion');
const estadoAcceso = document.querySelector('#estado-acceso');
const parametros = new URLSearchParams(location.search);
const claveAcceso = document.querySelector('#clave-acceso');
const mostrarClave = document.querySelector('#mostrar-clave');
const botonEntrar = document.querySelector('#entrar-acceso');
const textoEntrar = document.querySelector('#texto-entrar');
let accesoPreparado = false;
let enviandoAcceso = false;
let campoCsrf;

window.lucide?.createIcons();

if (parametros.has('error')) mostrarErrorAcceso('Usuario o contraseña incorrectos. Revisa tus datos e inténtalo de nuevo.');
if (parametros.has('salida')) estadoAcceso.textContent = 'Sesión cerrada.';

function mostrarErrorAcceso(mensaje) {
  estadoAcceso.classList.add('error-acceso');
  estadoAcceso.textContent = mensaje;
}

function cambiarVisibilidadClave(visible) {
  claveAcceso.type = visible ? 'text' : 'password';
  mostrarClave.setAttribute('aria-pressed', visible);
  mostrarClave.setAttribute('aria-label', visible ? 'Ocultar contraseña' : 'Mostrar contraseña');
}

mostrarClave.addEventListener('click', () => cambiarVisibilidadClave(claveAcceso.type === 'password'));

function indicarEnvio(enviando) {
  enviandoAcceso = enviando;
  inicio.setAttribute('aria-busy', enviando);
  botonEntrar.disabled = enviando || !accesoPreparado;
  textoEntrar.textContent = enviando ? 'Ingresando…' : 'Entrar';
}

inicio.addEventListener('submit', evento => {
  if (enviandoAcceso || !accesoPreparado) {
    evento.preventDefault();
    return;
  }
  cambiarVisibilidadClave(false);
  estadoAcceso.classList.remove('error-acceso');
  estadoAcceso.textContent = '';
  indicarEnvio(true);
});

window.addEventListener('pageshow', evento => {
  cambiarVisibilidadClave(false);
  if (evento.persisted) prepararAcceso();
});

async function prepararAcceso() {
  accesoPreparado = false;
  indicarEnvio(false);
  try {
    const respuesta = await fetch('/sesion/csrf');
    if (!respuesta.ok) throw new Error();
    const proteccion = await respuesta.json();
    const campo = document.createElement('input');
    campo.type = 'hidden';
    campo.name = proteccion.parameterName;
    campo.value = proteccion.token;
    campoCsrf?.remove();
    inicio.append(campo);
    campoCsrf = campo;
    accesoPreparado = true;
    indicarEnvio(false);
  } catch {
    mostrarErrorAcceso('No se pudo preparar el acceso. Recarga la página e inténtalo de nuevo.');
  }
}

prepararAcceso();
