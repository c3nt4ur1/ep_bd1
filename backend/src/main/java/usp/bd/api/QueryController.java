package usp.bd.api;

import org.springframework.web.bind.annotation.*;
import org.springframework.http.ResponseEntity;

import usp.bd.sql.InvalidQueryException;
import usp.bd.sql.RequestSQLConverter;

import java.util.Map;

@RestController
@RequestMapping("/api")
public class QueryController {

    @PostMapping("/query")
    public ResponseEntity<?> receiveQuery(@RequestBody QueryRequest request)
            throws InvalidQueryException {

        String sql = RequestSQLConverter.getQuery(request);
        
        return ResponseEntity.ok(Map.of("message", "Request received", "data", sql));
    }

    public class ReadController {

        @PostMapping("/read")
        public ResponseEntity<?> receiveReadQuery(@RequestBody QueryRequest request)
                throws InvalidQueryException {

            String sql = RequestSQLConverter.getQuery(request);
            
            return ResponseEntity.ok(Map.of("message", "Read request received", "data", sql));
        }
    }

    public class WriteController{

        @PostMapping("/update")
        public ResponseEntity<?> receiveReadQuery(@RequestBody QueryRequest request)
                throws InvalidQueryException {

            String sql = RequestSQLConverter.getQuery(request);
            
            return ResponseEntity.ok(Map.of("message", "Read request received", "data", sql));
        }

    }
    
}
