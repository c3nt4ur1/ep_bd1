-- RF12: busca de passageiros por código, parte do nome ou CPF (com ou sem máscara).
-- Campos vazios são ignorados; basta um deles casar.
WITH p AS (
    SELECT NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS codigo,
           NULLIF(TRIM(CAST(? AS VARCHAR)), '')                       AS nome,
           NULLIF(regexp_replace(CAST(? AS VARCHAR), '\D', '', 'g'), '') AS cpf
)
SELECT ps.cod_passageiro, ps.nome, ps.cpf, ps.nacionalidade, ps.data_nascimento
FROM passageiros ps
CROSS JOIN p
WHERE CAST(ps.cod_passageiro AS TEXT) = p.codigo
   OR ps.nome ILIKE '%' || p.nome || '%'
   OR ps.cpf = p.cpf
ORDER BY ps.nome
LIMIT 50;
