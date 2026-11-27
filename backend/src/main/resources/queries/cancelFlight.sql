-- RF08: cancela o voo (voo, partida, motivo obrigatório).
SELECT *
FROM fn_cancelar_voo(
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR)
);
