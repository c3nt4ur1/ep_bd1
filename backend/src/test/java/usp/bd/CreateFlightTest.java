package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class CreateFlightTest extends DatabaseTest {

    private static final String DEPARTURE = "2026-10-24T07:00:00";

    @Test
    void createsScheduledFlightAndRecordsInitialStatus() throws Exception {
        JsonNode created = query(
                "createFlight", 5100, 1007, "SBGR", "SBGL",
                DEPARTURE, "2026-10-24T08:00:00", "Voo extra"
        ).get(0);

        assertEquals(5100, created.get("cod_voo").asInt());
        assertEquals("programado", created.get("status_atual").asText());
        assertEquals(5100, query("searchFlights", "2026-10-24", "", "", "", "").get(0).get("cod_voo").asInt());

        JsonNode history = query("getFlightStatusHistory", 5100, DEPARTURE);
        assertEquals(1, history.size());
        assertEquals("programado", history.get(0).get("status").asText());
        assertEquals("Voo criado", history.get(0).get("descricao").asText());
    }

    @Test
    void rejectsInvalidRouteScheduleAircraftAndAircraftConflicts() throws Exception {
        assertEquals(422, call("createFlight", 5101, 1007, "SBGR", "SBGR",
                DEPARTURE, "2026-10-24T08:00:00", "").status());
        assertEquals(422, call("createFlight", 5102, 1007, "SBGR", "SBGL",
                DEPARTURE, DEPARTURE, "").status());
        assertEquals(422, call("createFlight", 5103, 1003, "SBGR", "SBGL",
                DEPARTURE, "2026-10-24T08:00:00", "").status());

        QueryResponse conflict = call("createFlight", 5104, 1007, "SBGR", "SBGL",
                "2026-10-22T07:00:00", "2026-10-22T09:00:00", "");
        assertEquals(422, conflict.status());
        assertTrue(conflict.message().contains("5007"), conflict.message());
    }

    @Test
    void rejectsRouteBeyondAircraftRange() throws Exception {
        QueryResponse response = call("createFlight", 5106, 1007, "SBGR", "KMIA",
                DEPARTURE, "2026-10-24T16:00:00", "");

        assertEquals(422, response.status());
        assertTrue(response.message().contains("Autonomia insuficiente"), response.message());
    }

    @Test
    void rejectsDuplicateFlightKey() throws Exception {
        Object[] parameters = {
                5105, 1007, "SBGR", "SBGL", DEPARTURE, "2026-10-24T08:00:00", ""
        };
        assertEquals(200, call("createFlight", parameters).status());
        assertEquals(409, call("createFlight", 5105, 1001, "SBGR", "SBGL",
                DEPARTURE, "2026-10-24T08:00:00", "").status());
    }
}
