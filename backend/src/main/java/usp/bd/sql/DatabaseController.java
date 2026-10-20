package usp.bd.sql;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

import java.net.URI;

public class DatabaseController {

    protected Connection databaseConnection;

    public boolean startConnection(URI databaseURI){
        try {
            String url = "jdbc:postgresql://" +
                    databaseURI.getAuthority() +
                    databaseURI.getPath();

            databaseConnection = DriverManager.getConnection(
                    url,
                    System.getenv("DB_USER"),
                    System.getenv("DB_PASSWORD")
            );

            return true;

        } catch (SQLException e) {
            System.err.println(
                    "Database connection failed: " + e.getMessage()
            );
            return false;
        }
    }


    public ResultSet runQuery(String query) throws InvalidQueryException{

        if(QueryValidator.authorizeQuery(query)){
            try{
                PreparedStatement preparedQuery = databaseConnection.prepareStatement(query);
                return preparedQuery.executeQuery();
            }catch(SQLException e){
                e.printStackTrace();
            }
        }else{
            throw new InvalidQueryException("The query was rejected by the query validator.");
        }

        return null;

    }
    
}
