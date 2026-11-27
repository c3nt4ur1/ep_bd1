package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/07-frontend.md, section 7.8 (Visão geral). */
class OverviewTest extends DatabaseTest {

    @Test
    void summarizesTheOperationDay() throws Exception {
        JsonNode summary = query("getDashboardSummary", "2026-10-21").get(0);
        assertEquals(6, summary.get("voos_dia").asInt());
        assertEquals(2, summary.get("voos_por_status").get("concluido").asInt());
        assertEquals(1, summary.get("voos_por_status").get("em_voo").asInt());
        assertEquals(1, summary.get("voos_atrasados").asInt());
        assertEquals(1, summary.get("voos_cancelados").asInt());
        assertEquals(8, summary.get("total_aeronaves").asInt());
        assertEquals(5, summary.get("aeronaves_por_status").get("em_operacao").asInt());
        assertEquals(1, summary.get("aeronaves_por_status").get("fora_de_servico").asInt());
        assertEquals(11, summary.get("passageiros_dia").asInt());
    }

    @Test
    void emptyDayHasZeroFlights() throws Exception {
        JsonNode summary = query("getDashboardSummary", "2026-01-01").get(0);
        assertEquals(0, summary.get("voos_dia").asInt());
        assertEquals(0, summary.get("voos_por_status").size());
        assertEquals(8, summary.get("total_aeronaves").asInt());
    }

    @Test
    void countsMovementsPerHourWithoutCancelledFlights() throws Exception {
        JsonNode hours = query("getHourlyMovements", "2026-10-21");
        assertEquals(24, hours.size());
        int departures = 0;
        int arrivals = 0;
        for (JsonNode hour : hours) {
            departures += hour.get("partidas").asInt();
            arrivals += hour.get("chegadas").asInt();
        }
        assertEquals(5, departures);
        assertEquals(5, arrivals);
        assertEquals(1, hours.get(9).get("partidas").asInt());
        assertEquals(2, hours.get(9).get("chegadas").asInt());
        assertEquals(0, hours.get(11).get("partidas").asInt());
    }

    @Test
    void listsMostRecentStatusChanges() throws Exception {
        JsonNode events = query("getRecentActivity", 5);
        assertEquals(5, events.size());
        assertEquals("voo", events.get(0).get("tipo").asText());
        assertEquals(5009, events.get(0).get("cod_voo").asInt());
        assertEquals("2026-10-22T13:30:00", events.get(0).get("datahora").asText());
        assertEquals(5003, events.get(1).get("cod_voo").asInt());
    }
}
