package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/05-passageiros-checkin-bagagem.md, RF07/RF11 (voo 5005, Boeing 787-9). */
class FlightDetailTest extends DatabaseTest {

    private static final String FLIGHT_5005 = "2026-10-21T09:00:00";

    private static JsonNode seat(JsonNode seatMap, String seat) {
        for (JsonNode row : seatMap) {
            if (seat.equals(row.get("assento").asText())) {
                return row;
            }
        }
        throw new AssertionError("Seat not found: " + seat);
    }

    @Test
    void returnsFlightHeaderAndStatusHistory() throws Exception {
        JsonNode flight = query("getFlight", 5005, FLIGHT_5005).get(0);
        assertEquals("em_voo", flight.get("status_atual").asText());
        assertEquals("Boeing 787-9", flight.get("modelo_aeronave").asText());
        assertEquals(296, flight.get("qtd_assentos").asInt());
        assertTrue(flight.get("distancia_km").asDouble() > 6000);

        JsonNode history = query("getFlightStatusHistory", 5005, FLIGHT_5005);
        assertEquals(1, history.size());
        assertEquals("em_voo", history.get(0).get("status").asText());
    }

    @Test
    void listsPassengersWithBaggage() throws Exception {
        JsonNode passengers = query("getFlightPassengers", 5005, FLIGHT_5005);
        List<Integer> codes = new ArrayList<>();
        passengers.forEach(passenger -> codes.add(passenger.get("cod_passageiro").asInt()));
        assertEquals(List.of(2005, 2006, 2007, 2008), codes);
        assertEquals("cancelado", passengers.get(3).get("status").asText());
        assertEquals(1, passengers.get(0).get("qtd_bagagens").asInt());
        assertEquals(22.10, passengers.get(0).get("peso_bagagens").asDouble(), 0.001);
    }

    @Test
    void computesOccupancy() throws Exception {
        JsonNode occupancy = query("getFlightOccupancy", 5005, FLIGHT_5005).get(0);
        assertEquals(3, occupancy.get("assentos_ocupados").asInt());
        assertEquals(293, occupancy.get("assentos_livres").asInt());
        assertEquals(1.0, occupancy.get("taxa_ocupacao_pct").asDouble(), 0.001);
    }

    @Test
    void buildsSeatMap() throws Exception {
        JsonNode seatMap = query("getFlightSeatMap", 5005, FLIGHT_5005);
        assertEquals(296, seatMap.size());
        assertTrue(seat(seatMap, "22C").get("ocupado").asBoolean());
        assertTrue(seat(seatMap, "22D").get("ocupado").asBoolean());
        assertTrue(seat(seatMap, "23A").get("ocupado").asBoolean());
        assertFalse(seat(seatMap, "23B").get("ocupado").asBoolean());
        assertEquals("Beatriz Costa", seat(seatMap, "22C").get("nome").asText());
    }

    @Test
    void unknownFlightReturnsNoRows() throws Exception {
        assertEquals(0, query("getFlight", 5005, "2026-10-21T10:00:00").size());
        assertEquals(0, query("getFlightSeatMap", 9999, FLIGHT_5005).size());
    }
}
