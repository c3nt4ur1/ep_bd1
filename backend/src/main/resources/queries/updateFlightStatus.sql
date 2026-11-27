-- RF05: novo status do voo (voo, partida, status, horário e descrição opcionais).
SELECT *
FROM fn_atualizar_status_voo(
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(? AS VARCHAR),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS TIMESTAMP),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR)
);
