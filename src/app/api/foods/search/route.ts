import { NextRequest, NextResponse } from "next/server";
import { FatSecretError, errorResponse, fatsecret } from "@/lib/fatsecret";
import { asArray, translateDescription, type FoodSummary } from "@/lib/food";
import { matchesWords, norm, queryWords } from "@/lib/search";
import { searchTaco, tacoAccent } from "@/lib/taco";
import { toEnglishQuery, translate } from "@/lib/translate";

type RawResult = {
  food_id: string;
  food_name: string;
  brand_name?: string;
  food_description?: string;
};
type SearchResponse = { foods?: { food?: RawResult | RawResult[] } };

async function searchFatSecret(expr: string) {
  // Pede 50 porque o filtro de relevância descarta as "correções" do FatSecret (pão → Kung Pao).
  const data = await fatsecret<SearchResponse>("foods/search/v1", {
    search_expression: expr,
    max_results: "50",
  });
  if (data.error) throw new FatSecretError(`Erro do FatSecret: ${data.error.message}`, 502);
  return asArray(data.foods?.food);
}

// "Per 1 cup - Calories: ..." → "1 cup"
const portionOf = (d = "") => /^Per (.+?) - /.exec(d)?.[1];

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim() ?? "";
  if (q.length < 2 || q.length > 100) {
    return NextResponse.json({ error: "Digite entre 2 e 100 caracteres." }, { status: 400 });
  }

  // TACO (local, em português) primeiro; FatSecret complementa.
  const taco = searchTaco(q);
  // Termo da TACO (comida brasileira) precisa estar no nome; marca só conta fora dela ("Diet Coke · Coca-Cola" sim, chocolate da marca "Frango" não).
  const text = (f: RawResult) =>
    taco.length ? f.food_name : `${f.food_name} ${f.brand_name ?? ""}`;
  let fatsecretFoods: FoodSummary[] = [];
  let warning: string | undefined;
  let translated = true;

  try {
    const ptWords = queryWords(q).map((w) => tacoAccent(w) ?? w);
    // Em paralelo: em português acha marcas brasileiras; traduzida para inglês acha o resto da base.
    const [ptResults, enResults] = await Promise.all([
      searchFatSecret(q),
      toEnglishQuery(q).then(async (en) =>
        norm(en) === norm(q)
          ? []
          : (await searchFatSecret(en)).filter((f) => matchesWords(text(f), queryWords(en))),
      ),
    ]);
    const seen = new Set<string>();
    const raw = [...ptResults.filter((f) => matchesWords(text(f), ptWords)), ...enResults]
      .filter((f) => !seen.has(f.food_id) && seen.add(f.food_id))
      .slice(0, 20);

    // Nomes e porções em português numa única chamada; sem cota, ficam em inglês.
    const strings = [
      ...new Set(
        raw.flatMap((f) => [f.food_name, portionOf(f.food_description) ?? ""]).filter(Boolean),
      ),
    ];
    const pt = strings.length ? await translate(strings, "pt") : [];
    translated = pt !== null;
    const tr = new Map(strings.map((s, i) => [s, pt?.[i] ?? s]));

    fatsecretFoods = raw.map((f) => {
      const portion = portionOf(f.food_description);
      const desc = f.food_description ?? "";
      return {
        id: String(f.food_id),
        name: tr.get(f.food_name) ?? f.food_name,
        originalName: f.food_name,
        brand: f.brand_name || undefined,
        source: "FatSecret",
        description: translateDescription(
          portion ? desc.replace(portion, tr.get(portion) ?? portion) : desc,
        ),
      };
    });
  } catch (e) {
    if (!taco.length) return errorResponse(e);
    // Com resultados da TACO, a falha do FatSecret vira só um aviso.
    if (!(e instanceof FatSecretError)) console.error(e);
    warning = `Resultados do FatSecret indisponíveis: ${e instanceof FatSecretError ? e.message : "erro inesperado."}`;
  }

  // Só guarda em cache a resposta completa (traduzida e sem aviso).
  return NextResponse.json(
    { foods: [...taco, ...fatsecretFoods], warning },
    warning || !translated ? undefined : { headers: { "Cache-Control": "public, s-maxage=3600" } },
  );
}
