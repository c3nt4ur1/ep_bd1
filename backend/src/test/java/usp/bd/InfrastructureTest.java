package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import usp.bd.sql.DatabaseController;
import usp.bd.sql.QueryExecutionException;

import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/01-infraestrutura.md */
class InfrastructureTest extends DatabaseTest {

    @Autowired
    private DatabaseController databaseController;

    @Test
    void listsAirportsAircraftAndModels() throws Exception {
        JsonNode airports = query("listAirports");
        assertEquals(9, airports.size());
        assertEquals("KMIA", airports.get(0).get("cod_icao").asText());

        JsonNode aircraft = query("listAircraft");
        assertEquals(8, aircraft.size());
        assertEquals(1001, aircraft.get(0).get("cod_aeronave").asInt());
        assertEquals("em_operacao", aircraft.get(0).get("status_atual").asText());
        assertEquals("em_manutencao", aircraft.get(2).get("status_atual").asText());

        JsonNode models = query("listAircraftModels");
        assertEquals(6, models.size());
        assertEquals(186, models.get(0).get("qtd_assentos").asInt());
    }

    @Test
    void returnsDatesWithoutTimeZoneAndParsedJson() throws Exception {
        List<Map<String, Object>> rows = databaseController.runQuery(
                "SELECT TIMESTAMP '2026-10-21 08:00:00' AS momento, DATE '2026-10-21' AS dia, "
                        + "'[1, 2]'::jsonb AS lista, ARRAY['a', 'b'] AS etiquetas",
                List.of());
        Map<String, Object> row = rows.get(0);
        assertEquals(LocalDateTime.of(2026, 10, 21, 8, 0), row.get("momento"));
        assertEquals(LocalDate.of(2026, 10, 21), row.get("dia"));
        assertInstanceOf(JsonNode.class, row.get("lista"));
        assertEquals(List.of("a", "b"), row.get("etiquetas"));

        JsonNode json = objectMapper.valueToTree(row);
        assertEquals("2026-10-21T08:00:00", json.get("momento").asText());
        assertEquals("2026-10-21", json.get("dia").asText());
        assertEquals(2, json.get("lista").get(1).asInt());
    }

    @Test
    void timestampParametersRoundTrip() throws Exception {
        List<Map<String, Object>> rows = databaseController.runQuery(
                "SELECT CAST(? AS TIMESTAMP) AS momento",
                List.of("2026-10-21T08:00:00"));
        assertEquals(LocalDateTime.of(2026, 10, 21, 8, 0), rows.get(0).get("momento"));
    }

    @Test
    void statementsWithoutRowsReturnAnEmptyList() throws Exception {
        assertEquals(List.of(), databaseController.runQuery(
                "UPDATE aeronaves SET observacoes = observacoes WHERE cod_aeronave = CAST(? AS INTEGER)",
                List.of(1001)));
    }

    @Test
    void mapsDatabaseErrorsToHttpStatus() {
        QueryExecutionException rule = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery(
                        "DO $$ BEGIN RAISE EXCEPTION 'Assento 17D ocupado.' USING ERRCODE = 'P0001'; END $$",
                        List.of()));
        assertEquals(HttpStatus.UNPROCESSABLE_ENTITY, rule.getStatus());
        assertEquals("Assento 17D ocupado.", rule.getMessage());

        QueryExecutionException duplicate = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery(
                        "INSERT INTO aeroportos (cod_icao, nome, cidade, pais, latitude, longitude) "
                                + "VALUES ('SBGR', 'x', 'x', 'x', 0, 0)",
                        List.of()));
        assertEquals(HttpStatus.CONFLICT, duplicate.getStatus());
        assertTrue(duplicate.getMessage().startsWith("Registro duplicado."));

        QueryExecutionException missing = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery(
                        "INSERT INTO aeronaves (cod_aeronave, cod_modelo_aeronave, ano_fabricacao) VALUES (9999, 99, 2020)",
                        List.of()));
        assertEquals(HttpStatus.BAD_REQUEST, missing.getStatus());
        assertTrue(missing.getMessage().startsWith("Referência inexistente."));

        QueryExecutionException invalid = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery("SELECT CAST(? AS INTEGER)", List.of("abc")));
        assertEquals(HttpStatus.BAD_REQUEST, invalid.getStatus());
        assertTrue(invalid.getMessage().startsWith("Valor inválido."));

        QueryExecutionException unexpected = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery("SELECT * FROM tabela_inexistente", List.of()));
        assertEquals(HttpStatus.INTERNAL_SERVER_ERROR, unexpected.getStatus());
        assertEquals("Erro ao executar a consulta.", unexpected.getMessage());
    }

    @Test
    void apiRejectsUnknownQueriesAndWrongParameterCount() throws Exception {
        QueryResponse unknown = call("consultaQueNaoExiste");
        assertEquals(400, unknown.status());

        QueryResponse wrongCount = call("listAirports", "extra");
        assertEquals(400, wrongCount.status());
        assertTrue(wrongCount.message().contains("espera 0"));
    }

    @Test
    void migrationsCreateSequencesViewsAndConstraints() throws Exception {
        List<Map<String, Object>> next = databaseController.runQuery(
                "SELECT nextval('seq_status_voo') AS voo, nextval('seq_status_aeronave') AS aeronave, "
                        + "nextval('seq_manutencao_aeronave') AS manutencao",
                List.of());
        assertEquals(10L, next.get(0).get("voo"));
        assertEquals(9L, next.get(0).get("aeronave"));
        assertEquals(6L, next.get(0).get("manutencao"));

        List<Map<String, Object>> status = databaseController.runQuery(
                "SELECT status FROM vw_status_atual_voo WHERE cod_voo = 5001", List.of());
        assertEquals("concluido", status.get(0).get("status"));

        QueryExecutionException seatTaken = assertThrows(QueryExecutionException.class, () ->
                databaseController.runQuery(
                        "UPDATE passageiro_voo SET assento = '22C' WHERE cod_passageiro = 2006 AND cod_voo = 5005",
                        List.of()));
        assertEquals(HttpStatus.CONFLICT, seatTaken.getStatus());
    }

    @Test
    void setupScriptsAreIdempotent() throws Exception {
        Path queries = Path.of("..", "queries");
        for (String script : List.of("sample_data.sql", "migrations.sql", "operations.sql")) {
            executeSql(Files.readString(queries.resolve(script), StandardCharsets.UTF_8));
        }
        List<Map<String, Object>> counts = databaseController.runQuery(
                "SELECT (SELECT COUNT(*) FROM voo) AS voos, (SELECT COUNT(*) FROM status_voo) AS status",
                List.of());
        assertEquals(9L, counts.get(0).get("voos"));
        assertEquals(9L, counts.get(0).get("status"));
    }

    @Test
    void helperFunctions() throws Exception {
        List<Map<String, Object>> seats = databaseController.runQuery(
                "SELECT COUNT(*) AS total, MAX(fileira) AS fileiras, "
                        + "(SELECT assento FROM fn_layout_assentos(146) ORDER BY fileira DESC, letra DESC LIMIT 1) AS ultimo "
                        + "FROM fn_layout_assentos(146)",
                List.of());
        assertEquals(146L, seats.get(0).get("total"));
        assertEquals(25, seats.get(0).get("fileiras"));
        assertEquals("25B", seats.get(0).get("ultimo"));

        List<Map<String, Object>> distance = databaseController.runQuery(
                "SELECT fn_distancia_km('SBGR', 'sbgl') AS km", List.of());
        double km = ((Number) distance.get(0).get("km")).doubleValue();
        assertTrue(km > 320 && km < 360, "SBGR-SBGL distance: " + km);
    }
}
