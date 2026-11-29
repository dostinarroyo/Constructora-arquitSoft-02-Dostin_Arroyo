package com.constructora.modulos.finanzas.infraestructura.persistencia;

import com.constructora.modulos.finanzas.aplicacion.caso.CalcularValorizacion.Resultado;
import com.constructora.modulos.finanzas.aplicacion.puerto.salida.RepositorioExpedientes;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Statement;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import static com.constructora.modulos.finanzas.dominio.ExpedienteFinanciero.*;

@Repository
class ExpedientesJdbc implements RepositorioExpedientes {
    private static final String REGISTROS = """
            SELECT e.*,p.nombre FROM expediente_finanzas e JOIN proyectos p ON p.id=e.proyecto_id
            """;
    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final RowMapper<Registro> registro = (r,i) -> new Registro(r.getLong("id"),r.getLong("proyecto_id"),r.getString("nombre"),
            r.getObject("inicio", LocalDate.class),r.getObject("fin",LocalDate.class),r.getTimestamp("fecha").toInstant(),
            r.getString("responsable"),r.getString("observaciones"),Estado.valueOf(r.getString("estado")),
            leer(r.getString("detalle"),new TypeReference<Detalle>() {}));

    ExpedientesJdbc(JdbcTemplate jdbc, ObjectMapper json) { this.jdbc=jdbc; this.json=json; }

    private String escribir(Object dato) {
        try { return json.writeValueAsString(dato); }
        catch (JsonProcessingException e) { throw new IllegalStateException("No se pudo guardar el detalle financiero.",e); }
    }

    private <T> T leer(String dato, TypeReference<T> tipo) {
        try { return json.readValue(dato,tipo); }
        catch (JsonProcessingException e) { throw new IllegalStateException("No se pudo leer el detalle financiero.",e); }
    }

    public void contrato(long obra,long version,List<Partida> partidas) {
        jdbc.update("INSERT INTO contrato_finanzas (proyecto_id,version_numero,partidas) VALUES (?,?,?)",obra,version,escribir(partidas));
    }

    public List<Partida> partidas(long obra,long version) {
        return jdbc.queryForList("SELECT partidas FROM contrato_finanzas WHERE proyecto_id=? AND version_numero=?",String.class,obra,version)
                .stream().findFirst().map(s -> leer(s,new TypeReference<List<Partida>>() {})).orElse(List.of());
    }

    @Override
    public Optional<BigDecimal> importeContractual(long obra) {
        return jdbc.query("SELECT importe FROM contrato_vigente_obra WHERE proyecto_id=?",
                (r,i)->r.getBigDecimal(1),obra).stream().filter(java.util.Objects::nonNull).findFirst();
    }

    public List<Registro> registros(Long obra) {
        return obra == null ? jdbc.query(REGISTROS+" ORDER BY e.id DESC",registro)
                : jdbc.query(REGISTROS+" WHERE e.proyecto_id=? ORDER BY e.id DESC",registro,obra);
    }

    public Optional<Registro> buscar(long id) {
        return jdbc.query(REGISTROS+" WHERE e.id=?",registro,id).stream().findFirst();
    }

    public long crear(Registro r) {
        var clave = new GeneratedKeyHolder();
        jdbc.update(c -> {
            var p = c.prepareStatement("""
                    INSERT INTO expediente_finanzas (proyecto_id,inicio,fin,fecha,responsable,observaciones,estado,detalle)
                    VALUES (?,?,?,?,?,?,?,?)
                    """, Statement.RETURN_GENERATED_KEYS);
            p.setLong(1,r.obra());
            p.setObject(2,r.inicio());
            p.setObject(3,r.fin());
            p.setTimestamp(4,Timestamp.from(r.fecha()));
            p.setString(5,r.responsable());
            p.setString(6,r.observaciones());
            p.setString(7,r.estado().name());
            p.setString(8,escribir(r.detalle()));
            return p;
        },clave);
        return clave.getKey().longValue();
    }

    public void actualizar(Registro r) {
        jdbc.update("UPDATE expediente_finanzas SET inicio=?,fin=?,observaciones=?,estado=?,detalle=? WHERE id=?",
                r.inicio(),r.fin(),r.observaciones(),r.estado().name(),escribir(r.detalle()),r.id());
    }

    public void liberar(long id) { jdbc.update("DELETE FROM ejecucion_valorizada WHERE expediente_id=?",id); }

    public void reservar(long id,List<Long> eventos) {
        jdbc.batchUpdate("INSERT INTO ejecucion_valorizada (evento_id,expediente_id) VALUES (?,?)",
                eventos.stream().map(e -> new Object[]{e,id}).toList());
    }

    public Set<Long> reservados(long obra, Long excepto) {
        return new HashSet<>(jdbc.queryForList("""
                SELECT x.evento_id FROM ejecucion_valorizada x JOIN expediente_finanzas e ON e.id=x.expediente_id
                WHERE e.proyecto_id=? AND e.id<>?
                """,Long.class,obra,excepto == null ? 0L : excepto));
    }

    public void auditar(long id,Auditoria a) {
        jdbc.update("INSERT INTO auditoria_finanzas (expediente_id,estado,accion,fecha,usuario,motivo) VALUES (?,?,?,?,?,?)",
                id,a.estado().name(),a.accion(),Timestamp.from(a.fecha()),a.usuario(),a.motivo());
    }

    public List<Auditoria> auditoria(long id) {
        return jdbc.query("SELECT * FROM auditoria_finanzas WHERE expediente_id=? ORDER BY id",(r,i) ->
                new Auditoria(Estado.valueOf(r.getString("estado")),r.getString("accion"),r.getTimestamp("fecha").toInstant(),
                        r.getString("usuario"),r.getString("motivo")),id);
    }

    public List<Pago> pagos(Long id) {
        String sql = "SELECT * FROM pago_finanzas";
        RowMapper<Pago> mapa = (r,i) -> new Pago(r.getLong("id"),r.getLong("expediente_id"),r.getObject("fecha",LocalDate.class),
                r.getBigDecimal("importe"),r.getString("medio"),r.getString("referencia"),r.getString("observaciones"),r.getString("usuario"));
        return id == null ? jdbc.query(sql+" ORDER BY id DESC",mapa) : jdbc.query(sql+" WHERE expediente_id=? ORDER BY id DESC",mapa,id);
    }

    public void pagar(Pago p) {
        jdbc.update("INSERT INTO pago_finanzas (expediente_id,fecha,importe,medio,referencia,observaciones,usuario) VALUES (?,?,?,?,?,?,?)",
                p.expediente(),p.fecha(),p.importe(),p.medio(),p.referencia(),p.observaciones(),p.usuario());
    }

    public void clasificar(long obra,Egreso g) {
        jdbc.update("INSERT INTO gasto_finanzas_detalle (gasto_id,proyecto_id,fecha,categoria,referencia) VALUES (?,?,?,?,?)",
                g.id(),obra,g.fecha(),g.categoria().name(),g.referencia());
    }

    public List<Egreso> gastos(long obra) {
        return jdbc.query("""
                SELECT g.id,g.fecha,g.concepto,g.importe,g.usuario,d.fecha operacion,d.categoria,d.referencia
                FROM gastos g LEFT JOIN gasto_finanzas_detalle d ON d.gasto_id=g.id WHERE g.proyecto_id=? ORDER BY g.id DESC
                """,(r,i) -> new Egreso(r.getLong("id"),r.getString("categoria") == null
                        ? r.getTimestamp("fecha").toInstant().atZone(java.time.ZoneId.of("America/Lima")).toLocalDate()
                        : r.getObject("operacion",LocalDate.class),
                r.getString("categoria") == null ? null : Categoria.valueOf(r.getString("categoria")),
                r.getString("concepto"),r.getBigDecimal("importe"),r.getString("referencia"),r.getString("usuario")),obra);
    }

    public List<Historico> historicos() {
        return jdbc.query("SELECT id,detalle FROM valorizaciones ORDER BY id DESC",(r,i) ->
                new Historico(r.getLong("id"),leer(r.getString("detalle"),new TypeReference<Resultado>() {})));
    }
}
