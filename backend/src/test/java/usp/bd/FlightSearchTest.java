package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

/** specs/02-voos-consultas.md, RF01. */
class FlightSearchTest extends DatabaseTest {

    private static List<Integer> flightCodes(JsonNode rows) {
        List<Integer> codes = new ArrayList<>();
        rows.forEach(row -> codes.add(row.get("cod_voo").asInt()));
        return codes;
    }

    @Test
    void filtersByDate() throws Exception {
        JsonNode flights = query("searchFlights", "2026-10-21", "", "", "", "");
        assertEquals(List.of(5004, 5001, 5005, 5002, 5006, 5003), flightCodes(flights));
    }

    @Test
    void filtersByOrigin() throws Exception {
        assertEquals(List.of(5004, 5001, 5005), flightCodes(query("searchFlights", "", "sbgr", "", "", "")));
    }

    @Test
    void filtersByAirportAsOriginOrDestination() throws Exception {
        assertEquals(List.of(5002, 5003, 5008), flightCodes(query("searchFlights", "", "", "", "SBBR", "")));
    }

    @Test
    void filtersByRouteAndReturnsDelay() throws Exception {
        JsonNode flights = query("searchFlights", "", "SBGR", "SBGL", "", "");
        assertEquals(List.of(5001), flightCodes(flights));
        assertEquals(7, flights.get(0).get("atraso_partida_min").asInt());
        assertEquals("concluido", flights.get(0).get("status_atual").asText());
        assertEquals("2026-10-21T08:00:00", flights.get(0).get("datahora_estimado_partida").asText());
        assertEquals("Airbus A320neo", flights.get(0).get("modelo_aeronave").asText());
    }

    @Test
    void filtersByCurrentStatus() throws Exception {
        assertEquals(List.of(5006), flightCodes(query("searchFlights", "", "", "", "", "cancelado")));
    }

    @Test
    void emptyFiltersListEveryFlight() throws Exception {
        assertEquals(9, query("searchFlights", "", "", "", "", "").size());
    }
}
