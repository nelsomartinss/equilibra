import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

// Módulo recarregado a cada teste: zera cache e pausa por 429.
const load = async () => {
  vi.resetModules();
  return import("./translate");
};

// Resposta no formato da Interactions API (texto JSON em output_text).
const reply = (translations: string[], status = 200) =>
  new Response(JSON.stringify({ output_text: JSON.stringify({ translations }) }), { status });

describe("translate", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    fetchMock.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("traduz em lote e usa o cache na segunda vez", async () => {
    const { translate } = await load();
    fetchMock.mockResolvedValueOnce(reply(["Arroz Branco", "1 xícara"]));
    expect(await translate(["White Rice", "1 cup", "White Rice"], "pt")).toEqual([
      "Arroz Branco",
      "1 xícara",
      "Arroz Branco",
    ]);
    expect(await translate(["White Rice"], "pt")).toEqual(["Arroz Branco"]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("devolve null sem chave, com resposta inválida ou com quantidade diferente", async () => {
    const { translate } = await load();
    vi.stubEnv("GEMINI_API_KEY", "");
    expect(await translate(["Rice"], "pt")).toBeNull();
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    fetchMock.mockResolvedValueOnce(reply(["a", "b"]));
    expect(await translate(["Rice"], "pt")).toBeNull();
    fetchMock.mockResolvedValueOnce(new Response("not json"));
    expect(await translate(["Rice"], "pt")).toBeNull();
    fetchMock.mockRejectedValueOnce(new Error("timeout"));
    expect(await translate(["Rice"], "pt")).toBeNull();
  });

  it("pausa as chamadas depois de um 429 (cota esgotada)", async () => {
    const { translate } = await load();
    fetchMock.mockResolvedValueOnce(new Response("", { status: 429 }));
    expect(await translate(["Rice"], "pt")).toBeNull();
    expect(await translate(["Beans"], "pt")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("toEnglishQuery: palavra conhecida não chama a IA; frase chama; sem IA usa o dicionário", async () => {
    const { toEnglishQuery } = await load();
    expect(await toEnglishQuery("Feijão")).toBe("beans");
    expect(await toEnglishQuery("maçãs")).toBe("apple");
    expect(fetchMock).not.toHaveBeenCalled();
    fetchMock.mockResolvedValueOnce(reply(["dulce de leche"]));
    expect(await toEnglishQuery("doce de leite")).toBe("dulce de leche");
    fetchMock.mockResolvedValueOnce(new Response("", { status: 500 }));
    expect(await toEnglishQuery("pão de queijo")).toBe("bread cheese");
  });
});
