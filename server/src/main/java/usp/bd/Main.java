package usp.bd;

import io.javalin.Javalin;
import io.javalin.http.staticfiles.Location;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.nio.file.Files;
import java.nio.file.Path;

public class Main {
    public static void main(String[] args) {
        var environment = loadEnvironment();
        var port = Integer.parseInt(environment.getOrDefault("PORT", "7070"));

        var app = Javalin.create(config -> {
            config.bundledPlugins.enableCors(cors -> cors.addRule(rule -> rule.anyHost()));
            config.staticFiles.add(staticFiles -> {
                staticFiles.hostedPath = "/";
                staticFiles.directory = "/public";
                staticFiles.location = Location.CLASSPATH;
            });
        });

        app.get("/", ctx -> ctx.redirect("/index.html"));
        app.get("/api/health", ctx -> ctx.json(Map.of("status", "ok")));
        app.get("/api/aircraft", ctx -> ctx.json(query(databaseUrl(environment), """
                SELECT registration, model, seats
                FROM aircraft
                ORDER BY registration
                """)));
        app.get("/api/flights", ctx -> ctx.json(query(databaseUrl(environment), """
                SELECT flight_number, departure_date, aircraft_registration, origin, destination
                FROM flight
                ORDER BY departure_date, flight_number
                """)));
        app.get("/api/passengers", ctx -> ctx.json(query(databaseUrl(environment), """
                SELECT passenger_id, first_name, last_name, date_of_birth,
                       document_number, document_issuing_country, nationality, email, phone
                FROM passenger
                ORDER BY last_name, first_name, passenger_id
                """)));
        app.get("/api/seats", ctx -> ctx.json(query(databaseUrl(environment), """
                SELECT flight_number, departure_date, row_number, seat_letter,
                       passenger_id, seat_type
                FROM seats
                ORDER BY departure_date, flight_number, row_number, seat_letter
                """)));
        app.exception(SQLException.class, (error, ctx) -> {
            ctx.status(500).json(Map.of("error", "Database query failed"));
            error.printStackTrace();
        });

        app.start("0.0.0.0", port);
    }

    private static Map<String, String> loadEnvironment() {
        var environment = new HashMap<>(System.getenv());
        var directory = Path.of("").toAbsolutePath().normalize();
        while (directory != null) {
            var envFile = directory.resolve(".env");
            if (Files.isRegularFile(envFile)) {
                try {
                    for (var line : Files.readAllLines(envFile)) {
                        var trimmedLine = line.trim();
                        if (trimmedLine.isEmpty() || trimmedLine.startsWith("#")) {
                            continue;
                        }
                        var separator = trimmedLine.indexOf('=');
                        if (separator <= 0) {
                            continue;
                        }
                        var key = trimmedLine.substring(0, separator).trim();
                        var value = trimmedLine.substring(separator + 1).trim();
                        if (value.length() >= 2 && value.startsWith("\"")
                                && value.endsWith("\"")) {
                            value = value.substring(1, value.length() - 1);
                        }
                        environment.putIfAbsent(key, value);
                    }
                } catch (Exception error) {
                    throw new IllegalStateException("Could not read " + envFile, error);
                }
                break;
            }
            directory = directory.getParent();
        }
        return environment;
    }

    private static String databaseUrl(Map<String, String> environment) {
        var connectionString = environment.get("POSTGRE_CONNECTION_STRING");
        if (connectionString == null || connectionString.isBlank()) {
            connectionString = environment.get("DATABASE_URL");
        }
        if (connectionString == null || connectionString.isBlank()) {
            throw new IllegalStateException(
                    "Set POSTGRE_CONNECTION_STRING or DATABASE_URL before starting the server");
        }
        if (!connectionString.startsWith("postgresql://")) {
            return connectionString;
        }

        try {
            var parsed = URI.create(connectionString);
            var jdbcUrl = new StringBuilder("jdbc:postgresql://")
                    .append(parsed.getHost());
            if (parsed.getPort() != -1) {
                jdbcUrl.append(':').append(parsed.getPort());
            }
            jdbcUrl.append(parsed.getRawPath());
            var query = parsed.getRawQuery();
            var userInfo = parsed.getUserInfo();
            if (userInfo != null) {
                var credentials = userInfo.split(":", 2);
                query = appendQuery(query, "user", credentials[0]);
                if (credentials.length == 2) {
                    query = appendQuery(query, "password", credentials[1]);
                }
            }
            return query == null ? jdbcUrl.toString() : jdbcUrl.append('?').append(query).toString();
        } catch (IllegalArgumentException error) {
            throw new IllegalStateException("Invalid PostgreSQL connection string", error);
        }
    }

    private static String appendQuery(String query, String key, String value) {
        var encodedValue = URLEncoder.encode(value, StandardCharsets.UTF_8);
        return (query == null || query.isBlank() ? "" : query + "&") + key + "=" + encodedValue;
    }

    private static List<Map<String, Object>> query(String databaseUrl, String sql)
            throws SQLException {
        try (Connection connection = DriverManager.getConnection(databaseUrl);
             var statement = connection.prepareStatement(sql);
             ResultSet resultSet = statement.executeQuery()) {
            var rows = new ArrayList<Map<String, Object>>();
            var metadata = resultSet.getMetaData();
            while (resultSet.next()) {
                var row = new LinkedHashMap<String, Object>();
                for (var column = 1; column <= metadata.getColumnCount(); column++) {
                    row.put(metadata.getColumnLabel(column), resultSet.getObject(column));
                }
                rows.add(row);
            }
            return rows;
        }
    }
}