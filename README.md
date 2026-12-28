# Equilibra

App web para pessoas com diabetes montarem o prato, somarem os carboidratos e calcularem a dose de insulina da refeição.

> **Ferramenta de apoio.** Confirme sempre a dose com sua equipe de saúde.

- Busca de alimentos em português: tabelas brasileiras embutidas no app (TACO e IBGE) e, como complemento, a [FatSecret Platform API](https://platform.fatsecret.com), chamada só no servidor.
- Atalhos para os alimentos mais usados ("Alimentos rápidos").
- Porção editável (quantidade e unidade), com macros recalculados na hora.
- Resumo do prato: carboidratos, proteínas, gorduras e calorias.
- Dose: `doseBruta = totalCarbo / relação` (padrão 1 UI para 15 g, configurável). A dose bruta é arredondada para 1 casa; depois, decimal ≥ 0,5 sobe e ≤ 0,4 desce.
- Prato, relação e tema ficam salvos no `localStorage` do aparelho.

Stack: Next.js (App Router), TypeScript, Tailwind CSS, Vitest, ESLint e Prettier.

## Rodando localmente

```bash
npm install
cp .env.example .env.local   # preencha as variáveis
npm run dev
```

| Script                 | O que faz                        |
| ---------------------- | -------------------------------- |
| `npm run dev`          | servidor de desenvolvimento      |
| `npm test`             | testes (Vitest)                  |
| `npm run lint`         | ESLint                           |
| `npm run format`       | formata o projeto com o Prettier |
| `npm run format:check` | confere a formatação sem alterar |
| `npm run build`        | build de produção                |

No commit, o Husky roda o lint-staged: ESLint com `--fix` e Prettier nos arquivos alterados.

## Variáveis de ambiente

Todas são lidas só no servidor. Nunca use o prefixo `NEXT_PUBLIC_` nelas. O modelo comentado está em `.env.example`.

| Variável                  | Obrigatória | Para que serve                                                       |
| ------------------------- | ----------- | -------------------------------------------------------------------- |
| `FATSECRET_CLIENT_ID`     | não\*       | credencial OAuth 2.0 do FatSecret                                    |
| `FATSECRET_CLIENT_SECRET` | não\*       | credencial OAuth 2.0 do FatSecret                                    |
| `FATSECRET_SCOPE`         | não         | `basic` (padrão) ou `premier`                                        |
| `GEMINI_API_KEY`          | não         | traduz os resultados do FatSecret para português                     |
| `GEMINI_MODEL`            | não         | troca o modelo padrão do Gemini (definido em `src/lib/translate.ts`) |

\* Sem o FatSecret, a busca usa só as tabelas brasileiras embutidas.

### FatSecret

1. Crie uma conta em <https://platform.fatsecret.com> e gere uma chave em **API Keys**.
2. Copie o **Client ID** e o **Client Secret** (OAuth 2.0) para o `.env.local`.
3. Libere o IP do servidor em **IP Restrictions**. Se aparecer _"IP do servidor não autorizado"_, o IP detectado aparece no log do servidor.
   - **Local:** libere o seu IP público.
   - **Vercel:** as funções usam IPs dinâmicos. Libere a faixa `0.0.0.0/0` (a segurança fica nas credenciais, que nunca saem do servidor) ou use um IP de saída fixo.

O token OAuth fica em cache no servidor e é renovado antes de expirar.

### Gemini (opcional)

Crie uma chave no [Google AI Studio](https://aistudio.google.com/apikey). Sem a chave, ou quando a cota acaba, o app continua funcionando, com os nomes em inglês. Antes de ativar, confira nos termos do Google se há custo e se o texto enviado (nomes de alimentos e termos de busca) pode ser usado por eles.

## Fontes de dados

### TACO e IBGE

- **TACO** — Tabela Brasileira de Composição de Alimentos, 4ª edição revisada e ampliada (NEPA/Unicamp, 2011). Fica em `src/data/taco.json`, com valores por 100 g. Foi gerada dos CSVs de [raulfdm/taco-api](https://github.com/raulfdm/taco-api) (MIT) e conferida contra a planilha original. Traço ("Tr") e "NA" viram 0. Os poucos itens sem kcal na tabela têm a kcal estimada por 4/4/9 kcal/g.
- **IBGE** — _Tabelas de Composição Nutricional dos Alimentos Consumidos no Brasil_ (POF 2008-2009). Cobre preparações que a TACO não tem, como arroz refogado e inhame cozido. Ficam em `src/lib/taco.ts`.
- Essas tabelas não trazem medidas caseiras, então esses alimentos usam gramas. Os dados não expiram.

Os atalhos de "Alimentos rápidos" ficam na lista `QUICK`, no fim de `src/components/Equilibra.tsx`.

### FatSecret

- **Relevância** (`src/lib/search.ts`): o FatSecret corrige a ortografia pensando em inglês ("pão" vira "Kung Pao"). Por isso o app pede mais resultados e só mantém aqueles em que cada palavra buscada inicia uma palavra do nome. Com acento, o acento é exigido; sem acento, a TACO sugere a forma correta ("pao" vira "pão"). A marca só conta quando o termo não está na TACO.
- **Português** (`src/lib/translate.ts`): a busca vai ao FatSecret em português e em inglês, em paralelo. Uma palavra conhecida é traduzida por um dicionário local; frases e os nomes dos resultados, pelo Gemini, com cache. O nome original aparece abaixo do traduzido, para conferir. Com `FATSECRET_SCOPE=premier`, o app também pede resultados localizados (`region=BR&language=pt`).
- **Validade de 24 h:** pelos [Termos do FatSecret](https://platform.fatsecret.com/terms), os dados deles não podem ficar guardados por mais de 24 h sem nova busca. Cada item do FatSecret no prato guarda a hora da busca. Ao abrir o app, itens vencidos são buscados de novo; se falhar, o item sai do prato com um aviso.
- **Atribuição:** o rodapé mostra o trecho oficial do FatSecret sem alterações, como pede a [política de atribuição](https://platform.fatsecret.com/attribution), e cita a TACO e o IBGE.

## Deploy na Vercel

1. Importe o repositório na Vercel.
2. Em **Settings → Environment Variables**, cadastre as variáveis acima.
3. Libere o IP no FatSecret e faça o deploy.

## Estrutura

```
src/
  app/
    api/foods/search/route.ts   # busca: tabelas locais + FatSecret
    api/foods/[id]/route.ts     # detalhes e porções de um alimento
    layout.tsx, page.tsx, globals.css
  components/
    Equilibra.tsx               # busca, atalhos, prato, resumo e dose
    LogoMark.tsx                # marca (mesmo desenho de app/icon.svg, o favicon)
    ThemeToggle.tsx
  data/taco.json                # TACO, por 100 g
  lib/
    fatsecret.ts                # OAuth, cache do token e erros (server-only)
    translate.ts                # tradução pt↔en (server-only)
    food.ts                     # tipos, porções, soma de macros, validade
    insulin.ts                  # cálculo e arredondamento da dose
    taco.ts                     # busca e detalhes nas tabelas locais
    search.ts                   # normalização e filtro de relevância
    useStored.ts                # estado salvo no localStorage
```

Os testes ficam ao lado do código (`*.test.ts`).

## Licença

Código sob a licença [MIT](LICENSE). Os dados da TACO e do IBGE seguem os termos das fontes originais, citadas acima.
