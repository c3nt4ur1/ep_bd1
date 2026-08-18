CREATE TABLE aircraft(
    registration VARCHAR(10) NOT NULL PRIMARY KEY,
    model VARCHAR(4) NOT NULL, --IATA model codes (e.g. B789),
    seats INTEGER NOT NULL CHECK (seats > 0)
);

CREATE TABLE flight(

    flight_number INTEGER NOT NULL CHECK (flight_number > 0),
    departure_date DATE NOT NULL,
    aircraft_registration VARCHAR(10) NOT NULL REFERENCES aircraft(registration),
    origin VARCHAR(4) NOT NULL, --Using ICAO codes (4 chars) e.g. SBGR for Guarulhos
    destination VARCHAR(4) NOT NULL,
    PRIMARY KEY(flight_number, departure_date)

    /*
     * Max seats and occupied seats will be derived from the aircraft and the seatmap respectivelly
     */

);

CREATE TABLE passenger (

    passenger_id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    first_name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100) NOT NULL,
    date_of_birth DATE NOT NULL,
    document_number VARCHAR(50) UNIQUE NOT NULL,
    document_issuing_country VARCHAR(3), -- Using ICAO country codes
    nationality VARCHAR(3),
    email VARCHAR(255),
    phone VARCHAR(30)

);

CREATE TABLE seats (
    flight_number INTEGER NOT NULL,
    departure_date DATE NOT NULL,

    row_number INTEGER NOT NULL,
    seat_letter CHAR(1) NOT NULL,

    passenger_id INTEGER REFERENCES passenger(passenger_id),
    seat_type INTEGER NOT NULL,

    PRIMARY KEY (
        flight_number,
        departure_date,
        row_number,
        seat_letter
    ),

    UNIQUE (flight_number, departure_date, passenger_id),

    FOREIGN KEY (flight_number,departure_date) REFERENCES flight (flight_number, departure_date)
);

