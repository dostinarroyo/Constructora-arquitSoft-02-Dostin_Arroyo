import http from 'k6/http';
import { fail } from 'k6';

export function iniciarSesion(base, usuario, clave) {
  if (!clave) fail('Falta la contraseña de pruebas para ' + usuario);
  const jar = new http.CookieJar();
  const previa = http.get(base + '/sesion/csrf', { jar });
  if (previa.status !== 200) fail('No se pudo obtener la protección CSRF.');
  const proteccion = previa.json();
  const acceso = http.post(base + '/login', {
    username: usuario, password: clave, [proteccion.parameterName]: proteccion.token,
  }, { jar, redirects: 0 });
  const cookie = acceso.cookies.JSESSIONID?.[0]?.value;
  if (acceso.status !== 302 || !cookie || !acceso.headers.Location?.endsWith('/')) {
    fail('No se pudo iniciar sesión como ' + usuario);
  }
  const actual = http.get(base + '/sesion/csrf', { jar });
  if (actual.status !== 200) fail('No se pudo preparar la sesión.');
  return {
    cookies: { JSESSIONID: { value: cookie, replace: true } },
    headers: { [actual.json('headerName')]: actual.json('token') },
  };
}
