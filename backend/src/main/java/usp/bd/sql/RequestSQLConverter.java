package usp.bd.sql;

import usp.bd.api.QueryRequest;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.StringJoiner;

public class RequestSQLConverter {

    public static String getQuery(QueryRequest request) throws InvalidQueryException {
        if (request == null) {
            throw new InvalidQueryException("A query request is required.");
        }

        String operation = required(request.getOperation(), "operation").toUpperCase();
        String table = identifier(request.getTable(), "table");

        return switch (operation) {
            case "SELECT" -> select(request, table);
            case "INSERT" -> insert(request, table);
            case "UPDATE" -> update(request, table);
            case "DELETE" -> delete(request, table);
            default -> throw new InvalidQueryException(
                    "Unsupported query operation: " + request.getOperation());
        };
    }

    private static String select(QueryRequest request, String table)
            throws InvalidQueryException {
        List<String> columns = request.getColumns();
        String selectedColumns = columns == null || columns.isEmpty()
                ? "*"
                : identifiers(columns, "columns");

        StringBuilder query = new StringBuilder("SELECT ")
                .append(selectedColumns)
                .append(" FROM ")
                .append(table)
                .append(conditions(" WHERE ", request.getWhere()));

        if (request.getGroupBy() != null && !request.getGroupBy().isEmpty()) {
            query.append(" GROUP BY ").append(identifiers(request.getGroupBy(), "groupBy"));
        }
        if (request.getHaving() != null && !request.getHaving().isEmpty()) {
            query.append(conditions(" HAVING ", request.getHaving()));
        }
        query.append(orderBy(request));
        appendPagination(request, query);
        return query.toString();
    }

    private static String insert(QueryRequest request, String table)
            throws InvalidQueryException {
        Map<String, Object> values = requiredValues(request, "values");
        String columns = identifiers(new ArrayList<>(values.keySet()), "values");
        StringJoiner literals = new StringJoiner(", ");
        for (Object value : values.values()) {
            literals.add(sqlLiteral(value));
        }
        return "INSERT INTO " + table + " (" + columns + ") VALUES (" + literals + ")";
    }

    private static String update(QueryRequest request, String table)
            throws InvalidQueryException {
        Map<String, Object> values = requiredValues(request, "values");
        StringJoiner assignments = new StringJoiner(", ");
        for (Map.Entry<String, Object> entry : values.entrySet()) {
            assignments.add(identifier(entry.getKey(), "values") + " = " + sqlLiteral(entry.getValue()));
        }
        return "UPDATE " + table + " SET " + assignments
                + conditions(" WHERE ", request.getWhere());
    }

    private static String delete(QueryRequest request, String table)
            throws InvalidQueryException {
        if (request.getWhere() == null || request.getWhere().isEmpty()) {
            throw new InvalidQueryException("DELETE requires at least one where condition.");
        }
        return "DELETE FROM " + table + conditions(" WHERE ", request.getWhere());
    }

    private static String conditions(String prefix, Map<String, Object> values)
            throws InvalidQueryException {
        if (values == null || values.isEmpty()) {
            return "";
        }
        StringJoiner conditions = new StringJoiner(" AND ", prefix, "");
        for (Map.Entry<String, Object> entry : values.entrySet()) {
            String column = identifier(entry.getKey(), "condition");
            conditions.add(entry.getValue() == null
                    ? column + " IS NULL"
                    : column + " = " + sqlLiteral(entry.getValue()));
        }
        return conditions.toString();
    }

    private static String orderBy(QueryRequest request) throws InvalidQueryException {
        if (request.getOrderBy() == null || request.getOrderBy().isEmpty()) {
            return "";
        }
        StringJoiner ordering = new StringJoiner(", ", " ORDER BY ", "");
        for (QueryRequest.OrderBy order : request.getOrderBy()) {
            if (order == null) {
                throw new InvalidQueryException("Order-by entries cannot be null.");
            }
            String direction = required(order.getDirection(), "orderBy direction").toUpperCase();
            if (!direction.equals("ASC") && !direction.equals("DESC")) {
                throw new InvalidQueryException("Order direction must be ASC or DESC.");
            }
            ordering.add(identifier(order.getColumn(), "orderBy column") + " " + direction);
        }
        return ordering.toString();
    }

    private static void appendPagination(QueryRequest request, StringBuilder query)
            throws InvalidQueryException {
        if (request.getLimit() != null) {
            if (request.getLimit() < 0) {
                throw new InvalidQueryException("limit cannot be negative.");
            }
            query.append(" LIMIT ").append(request.getLimit());
        }
        if (request.getOffset() != null) {
            if (request.getOffset() < 0) {
                throw new InvalidQueryException("offset cannot be negative.");
            }
            query.append(" OFFSET ").append(request.getOffset());
        }
    }

    private static Map<String, Object> requiredValues(QueryRequest request, String field)
            throws InvalidQueryException {
        Map<String, Object> values = "values".equals(field)
                ? request.getValues() : request.getHaving();
        if (values == null || values.isEmpty()) {
            throw new InvalidQueryException(field + " cannot be empty.");
        }
        return values;
    }

    private static String required(String value, String field) throws InvalidQueryException {
        if (value == null || value.isBlank()) {
            throw new InvalidQueryException(field + " is required.");
        }
        return value;
    }

    private static String identifier(String value, String field) throws InvalidQueryException {
        required(value, field);
        if (!value.matches("[A-Za-z_][A-Za-z0-9_]*")) {
            throw new InvalidQueryException("Invalid SQL identifier in " + field + ": " + value);
        }
        return value;
    }

    private static String identifiers(List<String> values, String field)
            throws InvalidQueryException {
        StringJoiner identifiers = new StringJoiner(", ");
        for (String value : values) {
            identifiers.add(identifier(value, field));
        }
        return identifiers.toString();
    }

    private static String sqlLiteral(Object value) throws InvalidQueryException {
        if (value == null) {
            return "NULL";
        }
        if (value instanceof Number || value instanceof Boolean) {
            if (value instanceof Double doubleValue && !Double.isFinite(doubleValue)
                    || value instanceof Float floatValue && !Float.isFinite(floatValue)) {
                throw new InvalidQueryException("Numeric values must be finite.");
            }
            return value.toString();
        }
        if (value instanceof String stringValue) {
            return "'" + stringValue.replace("'", "''") + "'";
        }
        throw new InvalidQueryException("Unsupported SQL value type: "
                + value.getClass().getSimpleName());
    }

}
