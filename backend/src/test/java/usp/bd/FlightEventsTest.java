package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/03-voos-operacao.md, RF06. */
class FlightEventsTest extends DatabaseTest {

    private static final String FLIGHT_5002 = "2026-10-21T10:30:00";

    private String passengerStatus(int passenger) throws Exception {
        for (JsonNode row : query("getFlightPassengers", 5002, FLIGHT_5002)) {
            if (row.get("cod_passageiro").asInt() == passenger) {
                return row.get("status").asText();
            }
        }
        throw new AssertionError("Passenger not found: " + passenger);
    }

    @Test
    void boardingTakeoffAndLanding() throws Exception {
        JsonNode boarding = query("registerFlightEvent", 5002, FLIGHT_5002, "embarque", "2026-10-21T10:00:00").get(0);
        assertEquals("2026-10-21T10:00:00", boarding.get("datahora_embarque").asText());
        assertEquals("programado", boarding.get("status_atual").asText());
        assertEquals(422, call("registerFlightEvent", 5002, FLIGHT_5002, "embarque", "").status());

        JsonNode boarded = query("boardPassenger", 2015, 5002, FLIGHT_5002).get(0);
        assertEquals("embarcou", boarded.get("status").asText());
        assertEquals(422, call("boardPassenger", 2015, 5002, FLIGHT_5002).status());

        JsonNode takeoff = query("registerFlightEvent", 5002, FLIGHT_5002, "decolagem", "2026-10-21T10:40:00").get(0);
        assertEquals("2026-10-21T10:40:00", takeoff.get("datahora_partida").asText());
        assertEquals("em_voo", takeoff.get("status_atual").asText());
        assertEquals(2, takeoff.get("passageiros_no_show").asInt());
        assertEquals("no_show", passengerStatus(2001));
        assertEquals("embarcou", passengerStatus(2015));

        QueryResponse early = call("registerFlightEvent", 5002, FLIGHT_5002, "pouso", "2026-10-21T10:35:00");
        assertEquals(422, early.status());

        JsonNode landing = query("registerFlightEvent", 5002, FLIGHT_5002, "pouso", "2026-10-21T12:20:00").get(0);
        assertEquals("2026-10-21T12:20:00", landing.get("datahora_chegada").asText());
        assertEquals("concluido", landing.get("status_atual").asText());
        assertEquals(10, query("searchFlights", "", "SBGL", "SBBR", "", "").get(0).get("atraso_partida_min").asInt());
    }

    @Test
    void eventsFollowTheStateMachine() throws Exception {
        assertEquals(422, call("registerFlightEvent", 5007, "2026-10-22T06:00:00", "pouso", "").status());
        assertEquals(422, call("registerFlightEvent", 5005, "2026-10-21T09:00:00", "decolagem", "").status());
        assertEquals(422, call("registerFlightEvent", 5001, "2026-10-21T08:00:00", "embarque", "").status());
        QueryResponse invalid = call("registerFlightEvent", 5007, "2026-10-22T06:00:00", "taxiamento", "");
        assertEquals(422, invalid.status());
        assertTrue(invalid.message().startsWith("Evento inválido"), invalid.message());
        assertEquals(422, call("registerFlightEvent", 5009, "2026-10-22T14:00:00", "decolagem", "2026-10-22T13:00:00").status());
    }

    @Test
    void passengersNeedCheckInToBoard() throws Exception {
        QueryResponse response = call("boardPassenger", 2001, 5002, FLIGHT_5002);
        assertEquals(422, response.status());
        assertTrue(response.message().contains("check-in necessário"), response.message());
    }
}
