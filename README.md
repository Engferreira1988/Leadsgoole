# LeadsGoole

Aplicação web para buscar leads locais no Google por nicho e região, revisar os resultados e exportar a base em planilha.

## Funcionalidades

- Busca local por `nicho` + `região`
- Seleção de 1 a 10 páginas por consulta
- Filtro visual só com leads que têm telefone
- Exclusão manual antes da exportação
- Exportação em `CSV` e `XLSX`
- Link direto para abrir o local no Google Maps

## Rodando localmente

1. Instale as dependências:

```bash
npm.cmd install
```

2. Inicie o servidor:

```bash
npm.cmd run dev
```

3. Acesse [http://localhost:3000](http://localhost:3000).

## Observações

- A coleta usa resultados locais do Google, então a estrutura do HTML pode mudar com o tempo.
- O endereço costuma ser o campo mais estável; telefone e site dependem da disponibilidade desses dados no painel do Google.

## Testes

```bash
npm.cmd run test
```
