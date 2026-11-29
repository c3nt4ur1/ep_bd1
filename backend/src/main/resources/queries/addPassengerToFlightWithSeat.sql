-- RF15: associa um passageiro cadastrado a um voo com assento opcional.
SELECT *
FROM fn_adicionar_passageiro_voo(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP),
    CAST(NULLIF(TRIM(CAST(? AS VARCHAR)), '') AS VARCHAR)
);
