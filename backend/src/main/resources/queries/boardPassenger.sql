-- RF06: embarque de um passageiro com check-in (passageiro, voo, partida).
SELECT *
FROM fn_embarcar_passageiro(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP)
);
