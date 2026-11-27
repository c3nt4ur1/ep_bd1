package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/04-aeronaves-manutencao.md, RF03 and RF10. */
class FleetTest extends DatabaseTest {

    private static final String START = "2026-10-21T00:00:00";
    private static final String END = "2026-10-21T23:59:00";

    private static JsonNode aircraft(JsonNode rows, int code) {
        for (JsonNode row : rows) {
            if (row.get("cod_aeronave").asInt() == code) {
                return row;
            }
        }
        throw new AssertionError("Aircraft not found: " + code);
    }

    @Test
    void fleetAvailabilityInAPeriod() throws Exception {
        JsonNode fleet = query("getAircraftAvailability", "", START, END);
        assertEquals(8, fleet.size());

        JsonNode inMaintenance = aircraft(fleet, 1003);
        assertFalse(inMaintenance.get("disponivel").asBoolean());
        assertTrue(inMaintenance.get("manutencao_no_periodo").asBoolean());
        assertEquals(1, inMaintenance.get("voos_no_periodo").asInt());
        assertEquals(5003, inMaintenance.get("voos").get(0).get("cod_voo").asInt());

        JsonNode flying = aircraft(fleet, 1005);
        assertFalse(flying.get("disponivel").asBoolean());
        assertEquals(1, flying.get("voos_no_periodo").asInt());

        JsonNode free = aircraft(fleet, 1007);
        assertTrue(free.get("disponivel").asBoolean());
        assertEquals(0, free.get("voos_no_periodo").asInt());

        JsonNode unavailable = aircraft(fleet, 1006);
        assertFalse(unavailable.get("disponivel").asBoolean());
        assertEquals("indisponivel", unavailable.get("status_atual").asText());
        assertEquals(0, unavailable.get("voos_no_periodo").asInt());

        assertTrue(fleet.get(0).get("disponivel").asBoolean(), "available aircraft come first");
    }

    @Test
    void availabilityOfOneAircraft() throws Exception {
        JsonNode rows = query("getAircraftAvailability", "1007", START, END);
        assertEquals(1, rows.size());
        assertTrue(rows.get(0).get("disponivel").asBoolean());
    }

    @Test
    void aircraftHeader() throws Exception {
        JsonNode aircraft = query("getAircraft", 1003).get(0);
        assertEquals("em_manutencao", aircraft.get("status_atual").asText());
        assertEquals("Inspecao preventiva", aircraft.get("tipo_manutencao_aberta").asText());
        assertTrue(query("getAircraft", 1001).get(0).get("cod_manutencao_aberta").isNull());
    }

    @Test
    void historyOfAircraft1001() throws Exception {
        JsonNode events = query("getAircraftHistory", 1001, "", "");
        List<String> types = new ArrayList<>();
        List<Integer> flights = new ArrayList<>();
        for (JsonNode event : events) {
            types.add(event.get("tipo").asText());
            if (!event.get("cod_voo").isNull()) {
                flights.add(event.get("cod_voo").asInt());
            }
        }
        assertEquals(List.of(5001, 5009), flights);
        assertEquals(List.of("status", "voo", "voo"), types);
        assertEquals("2026-10-21T06:00:00", events.get(0).get("inicio").asText());
        assertEquals("em_operacao", events.get(0).get("situacao").asText());
    }

    @Test
    void historyOfAircraft1002IncludesMaintenance() throws Exception {
        JsonNode events = query("getAircraftHistory", 1002, "", "");
        assertEquals(4, events.size());
        JsonNode maintenance = events.get(0);
        assertEquals("manutencao", maintenance.get("tipo").asText());
        assertEquals("2026-09-10T08:00:00", maintenance.get("inicio").asText());
        assertEquals("2026-09-12T18:00:00", maintenance.get("fim").asText());
        assertEquals("encerrada", maintenance.get("situacao").asText());
    }

    @Test
    void historyCanBeLimitedToAPeriodAndUnknownAircraftIsEmpty() throws Exception {
        assertEquals(1, query("getAircraftHistory", 1002, "2026-10-22T00:00:00", "2026-10-23T00:00:00").size());
        assertEquals(0, query("getAircraftHistory", 999, "", "").size());
    }
}
