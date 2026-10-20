package usp.bd.sql;

public class InvalidQueryException extends Exception {

    private static final long serialVersionUID = 1L;

    public InvalidQueryException() {
        super("The query is invalid.");
    }

    public InvalidQueryException(String message) {
        super(message);
    }

    public InvalidQueryException(String message, Throwable cause) {
        super(message, cause);
    }

    public InvalidQueryException(Throwable cause) {
        super(cause);
    }
}
