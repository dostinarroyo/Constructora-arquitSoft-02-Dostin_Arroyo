const baseUrl = process.env.CONSTRUCTORA_URL || 'http://127.0.0.1:8080';

async function csrf(cookie) {
  const respuesta = await fetch(baseUrl + '/sesion/csrf', { headers: { Cookie: cookie } });
  return {
    cookie: respuesta.headers.get('Set-Cookie')?.split(';', 1)[0] || cookie,
    proteccion: await respuesta.json(),
  };
}

async function iniciar(usuario, clave) {
  const previa = await csrf('');
  const acceso = await fetch(baseUrl + '/login', {
    method: 'POST',
    redirect: 'manual',
    headers: { Cookie: previa.cookie },
    body: new URLSearchParams({
      username: usuario,
      password: clave,
      [previa.proteccion.parameterName]: previa.proteccion.token,
    }),
  });
  const siguiente = acceso.headers.get('Set-Cookie')?.split(';', 1)[0] || previa.cookie;
  return { acceso, ...(await csrf(siguiente)) };
}

function encabezados(sesion) {
  return { Cookie: sesion.cookie, [sesion.proteccion.headerName]: sesion.proteccion.token };
}

module.exports = { baseUrl, iniciar, encabezados };
