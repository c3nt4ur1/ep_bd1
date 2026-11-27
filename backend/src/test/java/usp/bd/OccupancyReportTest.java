package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/06-relatorios.md, RF15 (21/10/2026 a 22/10/2026). */
class OccupancyReportTest extends DatabaseTest {

    private static JsonNode group(JsonNode rows, String field, String value) {
        for (JsonNode row : rows) {
            if (value.equals(row.get(field).asText())) {
                return row;
            }
        }
        throw new AssertionError("Group not found: " + value);
    }

    @Test
    void groupsByModel() throws Exception {
        JsonNode rows = query("getOccupancyReport", "2026-10-21", "2026-10-22", "modelo");
        JsonNode a320 = group(rows, "modelo", "Airbus A320neo");
        assertEquals(3, a320.get("qtd_voos").asInt());
        assertEquals(6, a320.get("assentos_ocupados").asInt());
        assertEquals(558, a320.get("assentos_ofertados").asInt());
        assertEquals(1.1, a320.get("taxa_ocupacao_pct").asDouble(), 0.001);

        JsonNode b737 = group(rows, "modelo", "Boeing 737-800");
        assertEquals(2, b737.get("qtd_voos").asInt());
        assertEquals(5, b737.get("assentos_ocupados").asInt());
        assertEquals(378, b737.get("assentos_ofertados").asInt());
        assertEquals(1.3, b737.get("taxa_ocupacao_pct").asDouble(), 0.001);

        for (JsonNode row : rows) {
            assertTrue(row.get("rota").isNull());
            assertTrue(!"Embraer E190-E2".equals(row.get("modelo").asText()), "cancelled flight 5006 must be excluded");
        }
    }

    @Test
    void groupsByRoute() throws Exception {
        JsonNode rows = query("getOccupancyReport", "2026-10-21", "2026-10-22", "rota");
        assertEquals(8, rows.size());
        assertEquals(1, group(rows, "rota", "SBGR → SBGL").get("qtd_voos").asInt());
        for (JsonNode row : rows) {
            assertTrue(!"SBCF → SBRJ".equals(row.get("rota").asText()));
        }
    }

    @Test
    void groupsByRouteAndModelWithInclusiveDates() throws Exception {
        JsonNode rows = query("getOccupancyReport", "2026-10-22", "2026-10-22", "rota_modelo");
        assertEquals(3, rows.size());
        JsonNode row = group(rows, "rota", "SBBR → SAEZ");
        assertEquals("Boeing 737-800", row.get("modelo").asText());
    }
}
