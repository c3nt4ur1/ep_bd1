package usp.bd.api;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;
import org.springframework.http.HttpStatus;

import usp.bd.sql.DatabaseController;
import usp.bd.sql.InvalidQueryException;
import usp.bd.sql.QueryRepository;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class QueryController {
    private final DatabaseController databaseController;
    private final QueryRepository queryRepository;

    public QueryController(DatabaseController databaseController, QueryRepository queryRepository) {
        this.databaseController = databaseController;
        this.queryRepository = queryRepository;
    }

    @PostMapping("/query")
    public ResponseEntity<?> receiveQuery(@RequestBody QueryRequest request)
            throws InvalidQueryException {
        if (request == null) {
            throw new InvalidQueryException("A query request is required.");
        }
        String sql = queryRepository.load(request.getQuery());
        List<Object> parameters = request.getParameters();
        return ResponseEntity.ok(Map.of(
                "message", "Query executed successfully",
                "data", databaseController.runQuery(sql,
                        parameters == null ? List.of() : parameters)
        ));
    }

    @ExceptionHandler(InvalidQueryException.class)
    public ResponseEntity<Map<String, String>> handleInvalidQuery(InvalidQueryException error) {
        return ResponseEntity.status(HttpStatus.BAD_REQUEST)
                .body(Map.of("message", error.getMessage()));
    }
}
