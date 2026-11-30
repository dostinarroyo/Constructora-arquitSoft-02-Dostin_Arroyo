package com.constructora.modulos.usuariosyroles.infraestructura;

import com.constructora.modulos.usuariosyroles.aplicacion.GestionarCuentas;
import com.constructora.modulos.usuariosyroles.dominio.Cuenta;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseBuilder;
import org.springframework.jdbc.datasource.embedded.EmbeddedDatabaseType;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;

import static com.constructora.modulos.usuariosyroles.dominio.Cuenta.Rol.*;
import static org.junit.jupiter.api.Assertions.*;

class RetiroRevisionTest {
    @Test
    void laMigracionDesactivaSinBorrarYPermiteReasignarElRol() {
        var base = new EmbeddedDatabaseBuilder().setType(EmbeddedDatabaseType.H2).generateUniqueName(true)
                .addScript("schema-h2.sql").build();
        try {
            var jdbc = new JdbcTemplate(base);
            var repo = new RepositorioCuentasJdbc(jdbc);
            var anterior = new Cuenta("revision-historica", "hash-de-prueba", REVISION, true, 4);
            repo.crear(anterior);
            repo.registrar(anterior.usuario(), "Usuarios", "Inicio de sesión", null, 200);
            assertFalse(new UsuarioAutenticado(anterior).isEnabled());

            var migracion = new ResourceDatabasePopulator(new ClassPathResource("schema-h2.sql"));
            migracion.execute(base);
            migracion.execute(base);

            var retirada = repo.buscar(anterior.usuario()).orElseThrow();
            assertEquals(REVISION, retirada.rol());
            assertFalse(retirada.activa());
            assertEquals(5, retirada.revision());
            assertEquals(anterior.usuario(), repo.auditoria(null).get(0).actor());
            assertEquals(6, repo.consultar(null, null, null, 1).roles().size());

            var cuentas = new GestionarCuentas(repo, clave -> clave);
            assertThrows(IllegalArgumentException.class, () -> cuentas.actualizar(anterior.usuario(), REVISION, true));
            assertTrue(cuentas.editar(anterior.usuario(), GERENCIA, null, null));
            assertFalse(repo.buscar(anterior.usuario()).orElseThrow().habilitada());
            assertTrue(cuentas.actualizar(anterior.usuario(), GERENCIA, true));
            assertTrue(repo.buscar(anterior.usuario()).orElseThrow().habilitada());
        } finally {
            base.shutdown();
        }
    }
}
