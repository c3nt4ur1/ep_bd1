package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/03-voos-operacao.md, RF04 (voo 5003 de 21/10 13:00, hoje na aeronave 1003). */
class ChangeAircraftTest extends DatabaseTest {

    private static final String FLIGHT_5003 = "2026-10-21T13:00:00";
    private static final String FLIGHT_5007 = "2026-10-22T06:00:00";

    private static JsonNode candidate(JsonNode rows, int aircraft) {
        for (JsonNode row : rows) {
            if (row.get("cod_aeronave").asInt() == aircraft) {
                return row;
            }
        }
        throw new AssertionError("Aircraft not listed: " + aircraft);
    }

    @Test
    void listsCandidatesWithReasons() throws Exception {
        JsonNode candidates = query("findAvailableAircraft", 5003, FLIGHT_5003);
        assertEquals(8, candidates.size());
        assertTrue(candidates.get(0).get("apta").asBoolean());

        assertTrue(candidate(candidates, 1007).get("apta").asBoolean());
        JsonNode busy = candidate(candidates, 1005);
        assertFalse(busy.get("apta").asBoolean());
        assertTrue(busy.get("motivo").asText().contains("5005"), busy.get("motivo").asText());
        assertTrue(candidate(candidates, 1006).get("motivo").asText().contains("indisponível"));
        assertTrue(candidate(candidates, 1003).get("atual").asBoolean());
    }

    @Test
    void rejectsBusyOrUnavailableAircraftAndClosedFlights() throws Exception {
        QueryResponse busy = call("changeFlightAircraft", 5003, FLIGHT_5003, 1005, "");
        assertEquals(422, busy.status());
        assertTrue(busy.message().contains("voo 5005"), busy.message());

        QueryResponse unavailable = call("changeFlightAircraft", 5003, FLIGHT_5003, 1006, "");
        assertEquals(422, unavailable.status());
        assertTrue(unavailable.message().contains("indisponível"), unavailable.message());

        assertEquals(422, call("changeFlightAircraft", 5003, FLIGHT_5003, 1003, "").status());
        assertEquals(422, call("changeFlightAircraft", 5003, FLIGHT_5003, 9999, "").status());
        assertEquals(422, call("changeFlightAircraft", 5001, "2026-10-21T08:00:00", 1007, "").status());
    }

    @Test
    void changesAircraftAndRecordsItInHistory() throws Exception {
        JsonNode result = query("changeFlightAircraft", 5003, FLIGHT_5003, 1007, "Aeronave 1003 em manutenção").get(0);
        assertEquals(1003, result.get("aeronave_anterior").asInt());
        assertEquals(1007, result.get("aeronave_nova").asInt());
        assertEquals(0, result.get("assentos_liberados").asInt());
        assertEquals("atrasado", result.get("status_atual").asText());

        assertEquals(1007, query("searchFlights", "", "SBBR", "SBSV", "", "").get(0).get("cod_aeronave").asInt());
        JsonNode history = query("getFlightStatusHistory", 5003, FLIGHT_5003);
        JsonNode last = history.get(history.size() - 1);
        assertEquals("atrasado", last.get("status").asText());
        assertEquals("Aeronave alterada de 1003 para 1007: Aeronave 1003 em manutenção", last.get("descricao").asText());
    }

    @Test
    void seatsMissingInTheNewLayoutAreCleared() throws Exception {
        query("finishMaintenance", 1003, "2026-10-21T16:00:00");
        executeSql("UPDATE passageiro_voo SET assento = '30F' WHERE cod_passageiro = 2011 AND cod_voo = 5007");

        JsonNode result = query("changeFlightAircraft", 5007, FLIGHT_5007, 1003, "").get(0);
        assertEquals(1, result.get("assentos_liberados").asInt());
        for (JsonNode passenger : query("getFlightPassengers", 5007, FLIGHT_5007)) {
            if (passenger.get("cod_passageiro").asInt() == 2011) {
                assertTrue(passenger.get("assento").isNull());
            }
        }
    }
}
