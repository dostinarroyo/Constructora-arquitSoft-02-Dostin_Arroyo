package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.RepositorioCuentas;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.HandlerMapping;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.util.Map;
import java.util.Set;

@Configuration
class AuditoriaWeb implements WebMvcConfigurer {
    private final RepositorioCuentas cuentas;

    AuditoriaWeb(RepositorioCuentas cuentas) {
        this.cuentas = cuentas;
    }

    @Override
    public void addInterceptors(InterceptorRegistry registro) {
        registro.addInterceptor(new HandlerInterceptor() {
            @Override
            public void afterCompletion(HttpServletRequest solicitud, HttpServletResponse respuesta, Object handler, Exception error) {
                if (solicitud.getUserPrincipal() == null || !Set.of("POST","PUT","PATCH","DELETE").contains(solicitud.getMethod())) return;
                String ruta = String.valueOf(solicitud.getAttribute(HandlerMapping.BEST_MATCHING_PATTERN_ATTRIBUTE));
                String modulo = modulo(ruta);
                if (modulo == null) return;
                String referencia = (String) solicitud.getAttribute("registroAuditoria");
                if (referencia == null && solicitud.getAttribute(HandlerMapping.URI_TEMPLATE_VARIABLES_ATTRIBUTE) instanceof Map<?,?> ids) {
                    referencia = ids.values().stream().map(String::valueOf).filter(v -> v.matches("[A-Za-z0-9._-]{1,64}"))
                            .sorted().reduce((a,b)->a+"/"+b).orElse(null);
                }
                String accion = switch (ruta) {
                    case "/api/usuarios" -> "Crear cuenta";
                    case "/api/usuarios/{usuario}" -> "Cambiar rol o estado";
                    case "/api/usuarios/{usuario}/perfil" -> "Editar perfil o rol";
                    case "/api/usuarios/{usuario}/clave" -> "Restablecer contraseña";
                    case "/api/materiales/{id}/movimientos" -> "Registrar movimiento";
                    default -> solicitud.getMethod()+" "+ruta.replaceFirst("^/api/[^/]+", "");
                };
                try {
                    cuentas.registrar(solicitud.getUserPrincipal().getName(),modulo,accion,referencia,
                            error == null ? respuesta.getStatus() : 500);
                } catch (RuntimeException fallo) {
                    LoggerFactory.getLogger(AuditoriaWeb.class).warn("No se pudo guardar el evento de auditoría de {}", modulo);
                }
            }
        }).addPathPatterns("/api/**");
    }

    private String modulo(String ruta) {
        if (ruta.startsWith("/api/usuarios")) return "Usuarios";
        if (ruta.startsWith("/api/materiales")) return "Almacén";
        if (ruta.startsWith("/api/proyectos")) return ruta.contains("/actividades") ? "Actividades" : "Proyectos";
        if (ruta.startsWith("/api/valorizaciones") || ruta.startsWith("/api/finanzas")) return "Finanzas y valorizaciones";
        return null;
    }
}
