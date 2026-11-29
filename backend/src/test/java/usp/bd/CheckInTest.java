package usp.bd;

import com.fasterxml.jackson.databind.JsonNode;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import usp.bd.sql.DatabaseController;
import usp.bd.sql.QueryRepository;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** specs/05-passageiros-checkin-bagagem.md, RF13. */
class CheckInTest extends DatabaseTest {

    private static final String FLIGHT_5002 = "2026-10-21T10:30:00";
    private static final String FLIGHT_5007 = "2026-10-22T06:00:00";
    private static final String FLIGHT_5008 = "2026-10-22T22:00:00";
    private static final String FLIGHT_5009 = "2026-10-22T14:00:00";

    @Autowired
    private DatabaseController databaseController;

    @Autowired
    private QueryRepository queryRepository;

    @Test
    void keepsTheReservedSeat() throws Exception {
        JsonNode pass = query("checkIn", 2001, 5002, FLIGHT_5002, "").get(0);
        assertEquals("08C", pass.get("assento").asText());
        assertEquals("Maria da Silva", pass.get("nome").asText());
        assertEquals("SBGL", pass.get("origem").asText());
        assertEquals("SBBR", pass.get("destino").asText());
        assertTrue(pass.hasNonNull("datahora_checkin"));

        JsonNode passengers = query("getFlightPassengers", 5002, FLIGHT_5002);
        for (JsonNode passenger : passengers) {
            if (passenger.get("cod_passageiro").asInt() == 2001) {
                assertEquals("realizou_checkin", passenger.get("status").asText());
            }
        }
    }

    @Test
    void normalizesTheRequestedSeat() throws Exception {
        assertEquals("08A", query("checkIn", 2011, 5007, FLIGHT_5007, "8a").get(0).get("assento").asText());
    }

    @Test
    void retrievesBoardingPassForReprintingAfterCheckIn() throws Exception {
        assertEquals(0, query("getBoardingPass", 2001, 5002, FLIGHT_5002).size());
        query("checkIn", 2001, 5002, FLIGHT_5002, "");

        JsonNode passes = query("getBoardingPass", 2001, 5002, FLIGHT_5002);
        assertEquals(1, passes.size());
        assertEquals("Maria da Silva", passes.get(0).get("nome").asText());
        assertEquals("08C", passes.get(0).get("assento").asText());
    }

    @Test
    void rejectsAnOccupiedSeat() throws Exception {
        QueryResponse response = call("checkIn", 2013, 5009, FLIGHT_5009, "17D");
        assertEquals(422, response.status());
        assertEquals("Assento 17D ocupado.", response.message());
    }

    @Test
    void rejectsRepeatedCheckInAndClosedFlights() throws Exception {
        QueryResponse repeated = call("checkIn", 2015, 5002, FLIGHT_5002, "");
        assertEquals(422, repeated.status());
        assertTrue(repeated.message().contains("check-in já realizado"), repeated.message());

        QueryResponse concluded = call("checkIn", 2005, 5004, "2026-10-21T07:30:00", "");
        assertEquals(422, concluded.status());
        assertTrue(concluded.message().startsWith("Check-in indisponível"), concluded.message());
    }

    @Test
    void rejectsSeatsOutsideTheLayoutAndMissingReservations() throws Exception {
        assertEquals(422, call("checkIn", 2011, 5007, FLIGHT_5007, "40A").status());
        assertEquals(422, call("checkIn", 2001, 5008, FLIGHT_5008, "").status());
    }

    @Test
    void concurrentCheckInsNeverShareASeat() throws Exception {
        executeSql("UPDATE passageiro_voo SET assento = NULL WHERE cod_voo = 5008");
        String sql = queryRepository.load("checkIn");
        List<Callable<List<Map<String, Object>>>> calls = new ArrayList<>();
        for (int passenger : new int[] {2009, 2010}) {
            calls.add(() -> databaseController.runQuery(sql, List.of(passenger, 5008, FLIGHT_5008, "")));
        }
        ExecutorService executor = Executors.newFixedThreadPool(2);
        try {
            List<String> seats = new ArrayList<>();
            for (Future<List<Map<String, Object>>> result : executor.invokeAll(calls)) {
                Object seat = result.get().get(0).get("assento");
                assertNotNull(seat);
                seats.add(seat.toString());
            }
            assertNotEquals(seats.get(0), seats.get(1));
        } finally {
            executor.shutdownNow();
        }
    }
}
