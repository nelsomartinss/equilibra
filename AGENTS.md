<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Projeto Equilibra

App pt-BR que soma carboidratos do prato e calcula a dose de insulina. Visão geral, variáveis e fontes de dados: `README.md`.

### Regras

- **Credenciais só no servidor.** `FATSECRET_*` e `GEMINI_*` são lidas apenas em módulos com `import "server-only"` (`src/lib/fatsecret.ts`, `src/lib/translate.ts`), usados pelos Route Handlers em `src/app/api/`. Nunca use `NEXT_PUBLIC_` nelas, nem as devolva ao cliente em respostas ou mensagens de erro.
- **Custo zero.** Não adicione serviço, API ou dependência paga. Recursos opcionais (como a tradução) precisam funcionar sem chave e falhar sem quebrar a busca.
- **Dose de insulina é crítica.** Qualquer mudança em `src/lib/insulin.ts`, nos valores nutricionais ou na soma de macros exige teste. Mantenha o aviso "Ferramenta de apoio" visível.
- **Dados nutricionais com fonte.** Alimento novo na base local precisa de fonte pública que permita reuso (TACO, IBGE) citada no rodapé e no README. Não copie dados de tabelas que proíbem reprodução.
- **Termos do FatSecret.** O trecho de atribuição no rodapé vai sem alteração. Dados do FatSecret salvos no aparelho expiram em 24 h (`isStale` em `src/lib/food.ts`); dados locais não expiram.
- **Ids estáveis.** O prato salvo no `localStorage` guarda ids de alimentos e de unidades: não renomeie ids existentes (`taco-*`, `ibge-*`, ids de unidade do FatSecret).
- **Interface em português, acessível e mobile-first**, no estilo GitHub (paleta Primer em `src/app/globals.css`, tema claro e escuro).

### Antes de entregar

```bash
npm run lint && npm test && npm run format:check && npm run build
```
