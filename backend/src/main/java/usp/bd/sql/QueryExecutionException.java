package usp.bd.sql;

import org.springframework.http.HttpStatus;

/**
 * A query reached the database and failed. Carries the HTTP status and the
 * user-facing message chosen from the PostgreSQL SQLState.
 */
public class QueryExecutionException extends Exception {

    private static final long serialVersionUID = 1L;

    private final HttpStatus status;

    public QueryExecutionException(HttpStatus status, String message, Throwable cause) {
        super(message, cause);
        this.status = status;
    }

    public HttpStatus getStatus() {
        return status;
    }
}
