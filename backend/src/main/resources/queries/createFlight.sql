-- Cria um voo programado e registra o status inicial.
SELECT *
FROM fn_criar_voo(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS VARCHAR),
    CAST(? AS VARCHAR),
    CAST(? AS TIMESTAMP),
    CAST(? AS TIMESTAMP),
    CAST(NULLIF(CAST(? AS VARCHAR), '') AS VARCHAR)
);
