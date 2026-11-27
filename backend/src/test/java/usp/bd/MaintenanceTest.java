package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/04-aeronaves-manutencao.md, RF09. */
class MaintenanceTest extends DatabaseTest {

    private String currentStatus(int aircraft) throws Exception {
        return query("getAircraft", aircraft).get(0).get("status_atual").asText();
    }

    @Test
    void cannotStartMaintenanceTwice() throws Exception {
        QueryResponse response = call("startMaintenance", 1003, "Corretiva", "", "2026-10-22T08:00:00");
        assertEquals(422, response.status());
        assertTrue(response.message().contains("já está em manutenção"), response.message());
    }

    @Test
    void finishingMaintenanceCountsCalendarDaysAndReleasesAircraft() throws Exception {
        JsonNode finished = query("finishMaintenance", 1003, "2026-10-23T00:00:00").get(0);
        assertEquals(4, finished.get("duracao_dias").asInt());
        assertEquals("2026-10-23T00:00:00", finished.get("data_fim").asText());
        assertEquals("em_operacao", currentStatus(1003));
        assertTrue(query("getAircraft", 1003).get(0).get("cod_manutencao_aberta").isNull());
    }

    @Test
    void startingMaintenanceListsAffectedFlights() throws Exception {
        JsonNode started = query("startMaintenance", 1002, "Corretiva", "Troca de pneus", "2026-10-22T08:00:00").get(0);
        assertEquals(6, started.get("cod_manutencao").asInt());
        JsonNode affected = started.get("voos_afetados");
        assertEquals(1, affected.size());
        assertEquals(5008, affected.get(0).get("cod_voo").asInt());
        assertEquals("em_manutencao", currentStatus(1002));
    }

    @Test
    void maintenanceRules() throws Exception {
        assertEquals(422, call("finishMaintenance", 1001, "").status());
        assertEquals(422, call("finishMaintenance", 1003, "2026-10-19T00:00:00").status());
        assertEquals(422, call("startMaintenance", 1001, " ", "", "").status());
        assertEquals(422, call("startMaintenance", 1008, "Corretiva", "", "").status());
        assertEquals(422, call("startMaintenance", 9999, "Corretiva", "", "").status());
    }

    @Test
    void updatesStatusWithoutMaintenance() throws Exception {
        JsonNode status = query("updateAircraftStatus", 1007, "indisponivel", "2026-10-22T07:00:00").get(0);
        assertEquals("indisponivel", status.get("status").asText());
        assertEquals("indisponivel", currentStatus(1007));

        QueryResponse again = call("updateAircraftStatus", 1007, "indisponivel", "");
        assertEquals(422, again.status());
        assertTrue(again.message().contains("já está"), again.message());
    }

    @Test
    void statusRules() throws Exception {
        assertEquals(422, call("updateAircraftStatus", 1001, "em_manutencao", "").status());
        assertEquals(422, call("updateAircraftStatus", 1001, "voando", "").status());
        QueryResponse openMaintenance = call("updateAircraftStatus", 1003, "em_operacao", "");
        assertEquals(422, openMaintenance.status());
        assertTrue(openMaintenance.message().contains("Encerrar manutenção"), openMaintenance.message());
        assertEquals(422, call("updateAircraftStatus", 1007, "indisponivel", "2026-10-01T00:00:00").status());
    }
}
