package com.constructora;

import org.junit.jupiter.api.Test;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.regex.Pattern;

import static org.junit.jupiter.api.Assertions.assertTrue;

class ArquitecturaTest {
    private static final Pattern IMPORTACION = Pattern.compile(
            "(?m)^import (?:static )?([^;]+);");

    @Test
    void elNucleoNoImportaAdaptadoresNiSpring() throws Exception {
        var infracciones = new ArrayList<String>();
        try (var archivos = Files.walk(Path.of("src/main/java/com/constructora/modulos"))) {
            for (var archivo : archivos.filter(p -> p.toString().endsWith(".java")).toList()) {
                String ruta = archivo.toString().replace('\\', '/');
                boolean dominio = ruta.contains("/dominio/");
                if (!dominio && !ruta.contains("/aplicacion/")) continue;
                var imports = IMPORTACION.matcher(Files.readString(archivo));
                while (imports.find()) {
                    String dependencia = imports.group(1);
                    boolean externa = dependencia.startsWith("org.springframework.") || dependencia.startsWith("java.sql.")
                            || dependencia.startsWith("jakarta.servlet.");
                    boolean adaptador = dependencia.contains(".infraestructura.") || dependencia.contains(".presentacion.");
                    if (externa || adaptador || dominio && dependencia.contains(".aplicacion."))
                        infracciones.add(ruta + " importa " + dependencia);
                }
            }
        }
        assertTrue(infracciones.isEmpty(), String.join(System.lineSeparator(), infracciones));
    }
}
