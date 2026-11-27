package usp.bd.sql;

import java.util.List;

/**
 * Checks a request against the registered query before it reaches the
 * database, so that a wrong number of parameters becomes a clear HTTP 400
 * instead of a JDBC error.
 */
public final class QueryValidator {

    private QueryValidator() {
    }

    public static void validateParameters(String queryName, String query, List<Object> parameters)
            throws InvalidQueryException {
        int expected = countParameters(query);
        int received = parameters == null ? 0 : parameters.size();
        if (expected != received) {
            throw new InvalidQueryException(String.format(
                    "A consulta %s espera %d parâmetro(s), mas recebeu %d.",
                    queryName, expected, received
            ));
        }
    }

    /**
     * Counts the JDBC {@code ?} placeholders, ignoring string literals, quoted
     * identifiers, dollar-quoted bodies, comments and the escaped {@code ??}.
     */
    public static int countParameters(String query) {
        int count = 0;
        int length = query.length();
        int index = 0;
        while (index < length) {
            char current = query.charAt(index);
            char next = index + 1 < length ? query.charAt(index + 1) : '\0';

            if (current == '\'' || current == '"') {
                index = skipQuoted(query, index, current);
            } else if (current == '-' && next == '-') {
                int end = query.indexOf('\n', index);
                index = end < 0 ? length : end + 1;
            } else if (current == '/' && next == '*') {
                int end = query.indexOf("*/", index + 2);
                index = end < 0 ? length : end + 2;
            } else if (current == '$' && dollarTag(query, index) != null) {
                String tag = dollarTag(query, index);
                int end = query.indexOf(tag, index + tag.length());
                index = end < 0 ? length : end + tag.length();
            } else if (current == '?') {
                if (next == '?') {
                    index += 2;
                } else {
                    count++;
                    index++;
                }
            } else {
                index++;
            }
        }
        return count;
    }

    private static int skipQuoted(String query, int start, char quote) {
        int index = start + 1;
        while (index < query.length()) {
            if (query.charAt(index) == quote) {
                if (index + 1 < query.length() && query.charAt(index + 1) == quote) {
                    index += 2;
                    continue;
                }
                return index + 1;
            }
            index++;
        }
        return query.length();
    }

    /** Returns the dollar-quote tag ({@code $$} or {@code $name$}) starting at {@code start}. */
    private static String dollarTag(String query, int start) {
        if (start > 0 && Character.isLetterOrDigit(query.charAt(start - 1))) {
            return null;
        }
        int index = start + 1;
        while (index < query.length()) {
            char character = query.charAt(index);
            if (character == '$') {
                return query.substring(start, index + 1);
            }
            if (!Character.isLetterOrDigit(character) && character != '_') {
                return null;
            }
            index++;
        }
        return null;
    }
}
