package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/03-voos-operacao.md, RF05. */
class FlightStatusTest extends DatabaseTest {

    private static final String FLIGHT_5002 = "2026-10-21T10:30:00";
    private static final String FLIGHT_5007 = "2026-10-22T06:00:00";

    @Test
    void delaysKeepTheScheduledDepartureAndAreRecordedInHistory() throws Exception {
        JsonNode delayed = query("updateFlightStatus", 5002, FLIGHT_5002, "atrasado", "2026-10-21T10:20:00", "Nova previsão: 11:15").get(0);
        assertEquals("atrasado", delayed.get("status").asText());
        assertEquals("Nova previsão: 11:15", delayed.get("descricao").asText());
        assertEquals(FLIGHT_5002, delayed.get("datahora_estimado_partida").asText());

        query("updateFlightStatus", 5002, FLIGHT_5002, "atrasado", "2026-10-21T10:50:00", "Nova previsão: 11:30");
        JsonNode history = query("getFlightStatusHistory", 5002, FLIGHT_5002);
        assertEquals(3, history.size());
        assertEquals("programado", history.get(0).get("status").asText());
        assertEquals("Nova previsão: 11:30", history.get(2).get("descricao").asText());
    }

    @Test
    void rejectsTransitionsOutsideTheStateMachine() throws Exception {
        QueryResponse skip = call("updateFlightStatus", 5007, FLIGHT_5007, "concluido", "", "");
        assertEquals(422, skip.status());
        assertEquals("Transição de \"programado\" para \"concluido\" não permitida.", skip.message());

        assertEquals(422, call("updateFlightStatus", 5001, "2026-10-21T08:00:00", "atrasado", "", "").status());
        assertEquals(422, call("updateFlightStatus", 5007, FLIGHT_5007, "voando", "", "").status());
        assertEquals(422, call("updateFlightStatus", 5009, "2026-10-22T14:00:00", "atrasado", "2026-10-22T13:00:00", "").status());
    }

    @Test
    void inFlightAndConcludedRecordDepartureAndArrival() throws Exception {
        assertEquals("em_voo", query("updateFlightStatus", 5002, FLIGHT_5002, "em_voo", "2026-10-21T10:40:00", "").get(0).get("status").asText());
        JsonNode flight = query("getFlight", 5002, FLIGHT_5002).get(0);
        assertEquals("2026-10-21T10:40:00", flight.get("datahora_partida").asText());

        JsonNode landed = query("updateFlightStatus", 5005, "2026-10-21T09:00:00", "concluido", "2026-10-21T17:40:00", "").get(0);
        assertEquals("concluido", landed.get("status").asText());
        assertEquals("2026-10-21T17:40:00", query("getFlight", 5005, "2026-10-21T09:00:00").get(0).get("datahora_chegada").asText());
    }

    @Test
    void cancellationNeedsAReasonAndCancelsReservations() throws Exception {
        QueryResponse withoutReason = call("updateFlightStatus", 5007, FLIGHT_5007, "cancelado", "", "");
        assertEquals(422, withoutReason.status());
        assertTrue(withoutReason.message().contains("motivo"), withoutReason.message());

        JsonNode cancelled = query("updateFlightStatus", 5007, FLIGHT_5007, "cancelado", "", "Tripulação indisponível").get(0);
        assertEquals("cancelado", cancelled.get("status").asText());
        assertEquals("cancelado", query("getFlightPassengers", 5007, FLIGHT_5007).get(0).get("status").asText());
    }
}
