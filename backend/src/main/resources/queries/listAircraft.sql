SELECT a.cod_aeronave,
       m.modelo,
       m.fabricante,
       m.qtd_assentos,
       s.status AS status_atual,
       a.cod_modelo_aeronave,
       a.ano_fabricacao
FROM aeronaves a
JOIN modelo_aeronave m ON m.cod_modelo_aeronave = a.cod_modelo_aeronave
LEFT JOIN vw_status_atual_aeronave s ON s.cod_aeronave = a.cod_aeronave
ORDER BY a.cod_aeronave;
