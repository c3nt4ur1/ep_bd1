-- RF14: comprovante de uma bagagem pela etiqueta (reimpressão).
SELECT * FROM fn_comprovante_bagagem(CAST(? AS VARCHAR));
