-- RF14: despacha uma bagagem (passageiro, voo, partida, peso em kg) e devolve o comprovante.
SELECT *
FROM fn_despachar_bagagem(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(? AS NUMERIC)
);
