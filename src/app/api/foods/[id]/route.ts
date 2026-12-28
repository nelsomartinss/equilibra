import { NextRequest, NextResponse } from "next/server";
import { errorResponse, fatsecret } from "@/lib/fatsecret";
import { normalizeFood } from "@/lib/food";
import { IBGE_PREFIX, TACO_PREFIX, tacoFood } from "@/lib/taco";
import { translate } from "@/lib/translate";

type FoodResponse = { food?: Parameters<typeof normalizeFood>[0] };

const CACHE = { headers: { "Cache-Control": "public, s-maxage=86400" } };
const notFound = () => NextResponse.json({ error: "Alimento não encontrado." }, { status: 404 });

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/foods/[id]">) {
  const { id } = await ctx.params;

  if (id.startsWith(TACO_PREFIX) || id.startsWith(IBGE_PREFIX)) {
    const food = tacoFood(id);
    return food ? NextResponse.json(food, CACHE) : notFound();
  }

  if (!/^\d{1,15}$/.test(id))
    return NextResponse.json({ error: "ID de alimento inválido." }, { status: 400 });

  try {
    const data = await fatsecret<FoodResponse>("food/v4", { food_id: id });
    if (data.error?.code === 106 || (!data.error && !data.food)) return notFound();
    if (data.error)
      return NextResponse.json(
        { error: `Erro do FatSecret: ${data.error.message}` },
        { status: 502 },
      );

    const food = normalizeFood(data.food!);
    if (food.units.length === 0) {
      return NextResponse.json(
        { error: "Este alimento não tem informação de porção." },
        { status: 422 },
      );
    }
    // Nome e rótulos das porções em português; o id da unidade fica estável (o prato salvo depende dele).
    const pt = await translate([food.name, ...food.units.map((u) => u.label)], "pt");
    if (!pt) return NextResponse.json(food); // sem tradução: não guarda em cache
    const [name, ...labels] = pt;
    return NextResponse.json(
      {
        ...food,
        name,
        originalName: food.name,
        units: food.units.map((u, i) => ({ ...u, label: labels[i] })),
      },
      CACHE,
    );
  } catch (e) {
    return errorResponse(e);
  }
}
