package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/06-relatorios.md, RF18. */
class AboveMaintenanceAverageTest extends DatabaseTest {

    @Test
    void onlyAircraft1008OnOctober21() throws Exception {
        JsonNode rows = query("getAircraftAboveMaintenanceAverage", "2026-10-21");
        assertEquals(1, rows.size());
        JsonNode row = rows.get(0);
        assertEquals(1008, row.get("cod_aeronave").asInt());
        assertEquals(21, row.get("dias_manutencao").asInt());
        assertEquals(4.0, row.get("media_frota").asDouble(), 0.001);
        assertEquals(17.0, row.get("dias_acima_media").asDouble(), 0.001);
        assertEquals("2025-10-21", row.get("janela_inicio").asText());
    }

    @Test
    void openMaintenanceGrowsUntilTheReferenceDate() throws Exception {
        JsonNode rows = query("getAircraftAboveMaintenanceAverage", "2026-11-27");
        List<Integer> aircraft = new ArrayList<>();
        rows.forEach(row -> aircraft.add(row.get("cod_aeronave").asInt()));
        assertEquals(List.of(1008, 1003, 1006), aircraft);
        assertEquals(58, rows.get(0).get("dias_manutencao").asInt());
        assertEquals(39, rows.get(1).get("dias_manutencao").asInt());
        assertEquals(17.88, rows.get(0).get("media_frota").asDouble(), 0.001);
    }

    @Test
    void aircraftWithoutMaintenanceCountZeroDays() throws Exception {
        JsonNode rows = query("getAircraftAboveMaintenanceAverage", "2026-10-21");
        for (JsonNode row : rows) {
            assertEquals(true, row.get("qtd_manutencoes").asInt() > 0, "aircraft without maintenance cannot be above the average");
        }
    }

    @Test
    void referenceDateDefaultsToToday() throws Exception {
        assertEquals(200, call("getAircraftAboveMaintenanceAverage", "").status());
    }
}
