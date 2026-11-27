package usp.bd.sql;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.postgresql.util.PSQLException;
import org.postgresql.util.ServerErrorMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;

import javax.sql.DataSource;
import java.sql.Array;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Runs the registered queries on a pooled connection and converts each row to a
 * JSON-friendly map.
 */
public class DatabaseController {

    private static final Logger LOGGER = LoggerFactory.getLogger(DatabaseController.class);

    /** SQLStates reported as "Valor inválido." (CHECK or malformed parameter). */
    private static final Set<String> INVALID_VALUE_STATES = Set.of(
            "23514", // check_violation
            "23502", // not_null_violation
            "22P02", // invalid_text_representation
            "22007", // invalid_datetime_format
            "22008", // datetime_field_overflow
            "22001", // string_data_right_truncation
            "22003"  // numeric_value_out_of_range
    );

    private final DataSource dataSource;
    private final ObjectMapper objectMapper;

    public DatabaseController(DataSource dataSource, ObjectMapper objectMapper) {
        this.dataSource = dataSource;
        this.objectMapper = objectMapper;
    }

    /**
     * Executes {@code query} with the positional {@code parameters}. Statements
     * that do not produce rows (for example an {@code UPDATE} without
     * {@code RETURNING}) return an empty list.
     */
    public List<Map<String, Object>> runQuery(String query, List<Object> parameters)
            throws QueryExecutionException {
        try (Connection connection = dataSource.getConnection();
             PreparedStatement statement = connection.prepareStatement(query)) {
            for (int index = 0; index < parameters.size(); index++) {
                statement.setObject(index + 1, parameters.get(index));
            }

            if (!statement.execute()) {
                return List.of();
            }
            try (ResultSet result = statement.getResultSet()) {
                return readRows(result);
            }
        } catch (SQLException error) {
            throw translate(error);
        }
    }

    private List<Map<String, Object>> readRows(ResultSet result) throws SQLException {
        ResultSetMetaData metaData = result.getMetaData();
        int columnCount = metaData.getColumnCount();
        List<Map<String, Object>> rows = new ArrayList<>();
        while (result.next()) {
            Map<String, Object> row = new LinkedHashMap<>();
            for (int column = 1; column <= columnCount; column++) {
                row.put(metaData.getColumnLabel(column), readValue(result, metaData, column));
            }
            rows.add(row);
        }
        return rows;
    }

    /**
     * Converts a column to a value that Jackson serializes without depending on
     * the JVM time zone: {@code timestamp} becomes {@link LocalDateTime}
     * ({@code 2026-10-21T08:00:00}), {@code date} becomes {@link LocalDate},
     * {@code json}/{@code jsonb} are parsed and arrays become lists.
     */
    private Object readValue(ResultSet result, ResultSetMetaData metaData, int column)
            throws SQLException {
        String typeName = metaData.getColumnTypeName(column);
        Object value = switch (typeName) {
            case "timestamp" -> result.getObject(column, LocalDateTime.class);
            case "timestamptz" -> result.getObject(column, OffsetDateTime.class);
            case "date" -> result.getObject(column, LocalDate.class);
            case "time" -> result.getObject(column, LocalTime.class);
            case "json", "jsonb" -> parseJson(result.getString(column));
            default -> result.getObject(column);
        };
        if (value instanceof Array array) {
            try {
                return toList(array.getArray());
            } finally {
                array.free();
            }
        }
        return value;
    }

    private Object parseJson(String json) throws SQLException {
        if (json == null) {
            return null;
        }
        try {
            return objectMapper.readTree(json);
        } catch (JsonProcessingException error) {
            throw new SQLException("Invalid JSON returned by the database", error);
        }
    }

    private static List<Object> toList(Object array) {
        List<Object> values = new ArrayList<>();
        for (Object element : (Object[]) array) {
            if (element instanceof Timestamp timestamp) {
                values.add(timestamp.toLocalDateTime());
            } else if (element instanceof java.sql.Date date) {
                values.add(date.toLocalDate());
            } else if (element instanceof Object[] nested) {
                values.add(toList(nested));
            } else {
                values.add(element);
            }
        }
        return values;
    }

    /**
     * Maps a database error to an HTTP status and a message that can be shown to
     * the user (specs/01-infraestrutura.md, section 1.2).
     */
    static QueryExecutionException translate(SQLException error) {
        String state = error.getSQLState() == null ? "" : error.getSQLState();
        ServerErrorMessage server = error instanceof PSQLException psqlError
                ? psqlError.getServerErrorMessage()
                : null;
        String serverMessage = server != null && server.getMessage() != null
                ? server.getMessage()
                : error.getMessage();
        String detail = server == null ? null : server.getDetail();
        String constraint = server == null ? null : server.getConstraint();

        if ("P0001".equals(state)) {
            return new QueryExecutionException(HttpStatus.UNPROCESSABLE_ENTITY, serverMessage, error);
        }
        if ("23505".equals(state)) {
            return new QueryExecutionException(
                    HttpStatus.CONFLICT,
                    withDetails("Registro duplicado.", constraint, detail),
                    error
            );
        }
        if ("23503".equals(state)) {
            return new QueryExecutionException(
                    HttpStatus.BAD_REQUEST,
                    withDetails("Referência inexistente.", constraint, detail),
                    error
            );
        }
        if (INVALID_VALUE_STATES.contains(state)) {
            return new QueryExecutionException(
                    HttpStatus.BAD_REQUEST,
                    withDetails("Valor inválido.", constraint, detail != null ? detail : serverMessage),
                    error
            );
        }

        LOGGER.error("Query failed with SQLState {}", state, error);
        return new QueryExecutionException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "Erro ao executar a consulta.",
                error
        );
    }

    private static String withDetails(String message, String constraint, String detail) {
        StringBuilder text = new StringBuilder(message);
        if (constraint != null && !constraint.isBlank()) {
            text.append(" Restrição: ").append(constraint).append('.');
        }
        if (detail != null && !detail.isBlank()) {
            text.append(' ').append(detail);
        }
        return text.toString();
    }
}
