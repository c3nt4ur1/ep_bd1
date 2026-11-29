-- RF15: associa um passageiro cadastrado a um voo programado ou atrasado.
SELECT *
FROM fn_adicionar_passageiro_voo(
    CAST(? AS INTEGER),
    CAST(? AS INTEGER),
    CAST(? AS TIMESTAMP)
);
