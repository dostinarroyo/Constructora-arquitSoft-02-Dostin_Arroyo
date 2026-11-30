package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.RepositorioCuentas;
import com.constructora.modulos.usuariosyroles.aplicacion.GestionarCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationTrustResolverImpl;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.authentication.LoginUrlAuthenticationEntryPoint;
import org.springframework.security.web.authentication.SimpleUrlAuthenticationSuccessHandler;
import org.springframework.security.web.servlet.util.matcher.PathPatternRequestMatcher;
import org.springframework.security.web.util.matcher.OrRequestMatcher;
import org.springframework.security.web.access.intercept.AuthorizationFilter;

import java.util.Locale;

import static org.springframework.http.HttpStatus.UNAUTHORIZED;

@Configuration
class SeguridadWeb {
    @Bean
    PasswordEncoder codificadorClaves() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    GestionarCuentas gestionarCuentas(RepositorioCuentas cuentas, PasswordEncoder claves) {
        return new GestionarCuentas(cuentas, claves::encode);
    }

    @Bean
    UserDetailsService cuentasParaSesion(RepositorioCuentas cuentas) {
        return usuario -> cuentas.buscar(usuario.strip().toLowerCase(Locale.ROOT))
                .map(UsuarioAutenticado::new)
                .orElseThrow(() -> new UsernameNotFoundException("Cuenta inválida"));
    }

    @Bean
    ApplicationRunner cuentasIniciales(RepositorioCuentas cuentas, PasswordEncoder claves,
                                        @Value("${CONSTRUCTORA_CLAVE_ADMIN:}") String admin,
                                        @Value("${CONSTRUCTORA_CLAVE_FINANZAS:}") String finanzas,
                                        @Value("${CONSTRUCTORA_CLAVE_PROYECTOS:}") String proyectos) {
        return argumentos -> {
            aprovisionar(cuentas, claves, "admin", admin, Cuenta.Rol.ADMINISTRADOR);
            aprovisionar(cuentas, claves, "finanzas", finanzas, Cuenta.Rol.FINANZAS);
            aprovisionar(cuentas, claves, "proyectos", proyectos, Cuenta.Rol.PROYECTOS);
        };
    }

    private void aprovisionar(RepositorioCuentas cuentas, PasswordEncoder claves, String usuario,
                             String clave, Cuenta.Rol rol) {
        if (clave.isBlank() || cuentas.buscar(usuario).isPresent()) {
            return;
        }
        int bytes = clave.getBytes(java.nio.charset.StandardCharsets.UTF_8).length;
        if (bytes < 12 || bytes > 72) {
            throw new IllegalArgumentException("La clave inicial debe tener entre 12 y 72 bytes.");
        }
        try {
            cuentas.crear(new Cuenta(usuario, claves.encode(clave), rol, true, 0));
        } catch (DuplicateKeyException yaCreada) {
            // Otra instancia aprovisionó esta cuenta.
        }
    }

    @Bean
    SecurityFilterChain seguridad(HttpSecurity http, RepositorioCuentas cuentas) throws Exception {
        var rutas = PathPatternRequestMatcher.withDefaults();
        var api = new OrRequestMatcher(rutas.matcher("/api/**"), rutas.matcher("/sesion"));
        var confianza = new AuthenticationTrustResolverImpl();
        var inicio = new LoginUrlAuthenticationEntryPoint("/login.html");
        var noAutenticado = new HttpStatusEntryPoint(UNAUTHORIZED);
        var ingresoCorrecto = new SimpleUrlAuthenticationSuccessHandler("/");
        http.authorizeHttpRequests(acceso -> acceso
                        .requestMatchers("/login.html", "/login.js", "/estilos.css", "/sesion/csrf", "/error").permitAll()
                        .requestMatchers(HttpMethod.GET, "/lucide.min.js", "/InterVariable.woff2", "/obra-cabecera.jpg").permitAll()
                        .requestMatchers(HttpMethod.GET, "/api/valorizaciones/*").hasAnyRole("FINANZAS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/finanzas/obras/*").hasAnyRole("FINANZAS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/finanzas/gestion/valorizaciones", "/api/finanzas/gestion/valorizaciones/*",
                                "/api/finanzas/gestion/valorizaciones/*/pdf").hasAnyRole("FINANZAS", "REVISION", "GERENCIA")
                        .requestMatchers(HttpMethod.GET, "/api/finanzas/gestion/obras/*/resumen", "/api/finanzas/gestion/obras/*/presupuestos",
                                "/api/finanzas/gestion/obras/*/gastos", "/api/finanzas/gestion/obras/*/pagos",
                                "/api/finanzas/gestion/legadas").hasAnyRole("FINANZAS", "REVISION")
                        .requestMatchers(HttpMethod.POST, "/api/finanzas/gestion/valorizaciones/*/observar").hasRole("REVISION")
                        .requestMatchers(HttpMethod.POST, "/api/finanzas/gestion/valorizaciones/*/resolver").hasRole("GERENCIA")
                        .requestMatchers(HttpMethod.GET, "/api/equipos", "/api/equipos/*").hasAnyRole("PROYECTOS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/personal/asignaciones").hasAnyRole("PERSONAL", "PROYECTOS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/usuarios").hasAnyRole("ADMINISTRADOR", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/materiales/*/movimientos").hasAnyRole("ALMACEN", "REVISION")
                        .requestMatchers("/api/valorizaciones/**").hasRole("FINANZAS")
                        .requestMatchers("/api/finanzas/**").hasRole("FINANZAS")
                        .requestMatchers("/api/equipos", "/api/equipos/**").hasRole("PROYECTOS")
                        .requestMatchers(HttpMethod.GET, "/api/personal").hasAnyRole("PERSONAL", "PROYECTOS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/personal/costos/*").hasAnyRole("PERSONAL", "FINANZAS")
                        .requestMatchers(HttpMethod.POST, "/api/personal/asignaciones/*/finalizacion").hasAnyRole("PERSONAL", "PROYECTOS")
                        .requestMatchers("/api/personal/asignaciones").hasAnyRole("PERSONAL", "PROYECTOS")
                        .requestMatchers("/api/personal", "/api/personal/**").hasRole("PERSONAL")
                        .requestMatchers("/api/usuarios", "/api/usuarios/**").hasRole("ADMINISTRADOR")
                        .requestMatchers(HttpMethod.GET, "/api/reportes/panel").hasAnyRole("GERENCIA", "REVISION")
                        .requestMatchers("/api/reportes/panel").hasRole("GERENCIA")
                        .requestMatchers(HttpMethod.GET, "/api/reportes", "/api/reportes/**").hasAnyRole("GERENCIA", "PROYECTOS", "ALMACEN", "PERSONAL", "FINANZAS", "REVISION")
                        .requestMatchers("/api/reportes", "/api/reportes/**").hasAnyRole("GERENCIA", "PROYECTOS", "ALMACEN", "PERSONAL", "FINANZAS")
                        .requestMatchers(HttpMethod.GET, "/api/materiales").hasAnyRole("ALMACEN", "PROYECTOS", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/materiales/kardex").hasAnyRole("ALMACEN", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/materiales/consumo/*").hasAnyRole("ALMACEN", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/materiales/entregas/*").hasAnyRole("ALMACEN", "FINANZAS", "REVISION")
                        .requestMatchers("/api/materiales", "/api/materiales/**").hasRole("ALMACEN")
                        .requestMatchers(HttpMethod.POST, "/api/proyectos/archivo/solicitudes").hasRole("PROYECTOS")
                        .requestMatchers(HttpMethod.PUT, "/api/proyectos/archivo/solicitudes/*").hasRole("GERENCIA")
                        .requestMatchers(HttpMethod.GET, "/api/proyectos/archivo/solicitudes", "/api/proyectos/archivo/obras/*/dependencias").hasAnyRole("PROYECTOS", "GERENCIA")
                        .requestMatchers("/api/proyectos/archivo/**").denyAll()
                        .requestMatchers(HttpMethod.POST, "/api/proyectos").hasRole("PROYECTOS")
                        .requestMatchers(HttpMethod.GET, "/api/proyectos").hasAnyRole("PROYECTOS", "FINANZAS", "GERENCIA", "ALMACEN", "PERSONAL", "REVISION")
                        .requestMatchers(HttpMethod.GET, "/api/proyectos/*/actividades/partidas").hasAnyRole("FINANZAS", "REVISION")
                        .requestMatchers(HttpMethod.PUT, "/api/proyectos/*/actividades/*/archivo").hasRole("GERENCIA")
                        .requestMatchers(HttpMethod.GET, "/api/proyectos/*/actividades").hasAnyRole("PROYECTOS", "GERENCIA", "PERSONAL", "REVISION", "ALMACEN")
                        .requestMatchers(HttpMethod.GET, "/api/proyectos/**").hasAnyRole("PROYECTOS", "GERENCIA", "REVISION")
                        .requestMatchers("/api/proyectos/**").hasRole("PROYECTOS")
                        .anyRequest().authenticated())
                .addFilterBefore(new VigenciaSesion(cuentas), AuthorizationFilter.class)
                .requestCache(cache -> cache.disable())
                .formLogin(login -> login.loginPage("/login.html").loginProcessingUrl("/login")
                        .failureUrl("/login.html?error").successHandler((solicitud, respuesta, usuario) -> {
                            cuentas.registrar(usuario.getName(), "Usuarios", "Inicio de sesión", null, 200);
                            ingresoCorrecto.onAuthenticationSuccess(solicitud, respuesta, usuario);
                        }).permitAll())
                .logout(salida -> salida.logoutSuccessUrl("/login.html?salida").deleteCookies("JSESSIONID"))
                .exceptionHandling(errores -> errores
                        .authenticationEntryPoint((solicitud, respuesta, error) ->
                                (api.matches(solicitud) ? noAutenticado : inicio).commence(solicitud, respuesta, error))
                        .accessDeniedHandler((solicitud, respuesta, error) -> {
                            var usuario = SecurityContextHolder.getContext().getAuthentication();
                            respuesta.setStatus(api.matches(solicitud) && !confianza.isAuthenticated(usuario)
                                    ? HttpServletResponse.SC_UNAUTHORIZED : HttpServletResponse.SC_FORBIDDEN);
                        }));
        return http.build();
    }
}
