"use client";

import { useEffect, useId, useState, useSyncExternalStore } from "react";
import {
  isStale,
  itemMacros,
  plateTotals,
  refreshItem,
  type Food,
  type FoodSummary,
  type Macros,
  type PlateItem,
} from "@/lib/food";
import { DEFAULT_RATIO, finalDose, rawDose } from "@/lib/insulin";
import { useStored } from "@/lib/useStored";

const EMPTY: PlateItem[] = [];
const noop = () => () => {};

const n1 = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const parseNum = (v: string) => {
  const n = Number(v.trim().replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : NaN;
};

const btn =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-md border px-4 text-sm font-medium transition-colors disabled:opacity-60";
const btnPrimary = `${btn} border-accent bg-accent text-accent-fg hover:opacity-90`;
const btnDefault = `${btn} border-border bg-surface text-fg hover:border-muted`;
const field =
  "min-h-11 w-full rounded-md border border-border bg-bg px-3 text-base text-fg placeholder:text-muted aria-invalid:border-danger sm:text-sm";

export function Equilibra() {
  // Só renderiza no cliente: prato e relação vêm do localStorage.
  const hydrated = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const [plate, setPlate] = useStored("equilibra:prato", EMPTY);
  const [ratio, setRatio] = useStored("equilibra:relacao", DEFAULT_RATIO);
  const [searchOpen, setSearchOpen] = useState(false);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [addError, setAddError] = useState("");
  const [newKey, setNewKey] = useState("");
  const [notice, setNotice] = useState("");

  // Itens do FatSecret com mais de 24 h: busca de novo; se falhar, remove e avisa (a dose muda).
  useEffect(() => {
    const now = Date.now();
    const stale = plate.filter((i) => isStale(i, now));
    if (!stale.length) return;
    let cancelled = false;
    const load = (id: string) =>
      fetch(`/api/foods/${id}`)
        .then((r) => (r.ok ? (r.json() as Promise<Food>) : null))
        .catch(() => null);
    // Uma nova tentativa antes de remover, para não perder o item por falha momentânea.
    const retry = (id: string) => new Promise((r) => setTimeout(r, 2000)).then(() => load(id));
    Promise.all(stale.map(async (i) => (await load(i.food.id)) ?? (await retry(i.food.id)))).then(
      (fresh) => {
        if (cancelled) return;
        const byKey = new Map(stale.map((i, n) => [i.key, fresh[n]]));
        setPlate((p) =>
          p.flatMap((i) => {
            if (!byKey.has(i.key)) return [i];
            const f = byKey.get(i.key);
            return f ? [refreshItem(i, f, now)] : [];
          }),
        );
        const removed = stale.filter((_, n) => !fresh[n]).map((i) => i.food.name);
        if (removed.length) {
          setNotice(
            `Removido do prato: ${removed.join(", ")}. Dados do FatSecret valem 24 h e não foi possível atualizá-los agora — adicione de novo para recalcular a dose.`,
          );
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [plate, setPlate]);

  if (!hydrated) return <p className="text-sm text-muted">Carregando…</p>;

  const showSearch = searchOpen || plate.length === 0;
  const update = (key: string, patch: Partial<PlateItem>) =>
    setPlate((p) => p.map((i) => (i.key === key ? { ...i, ...patch } : i)));

  async function add(id: string) {
    setLoadingId(id);
    setAddError("");
    try {
      const res = await fetch(`/api/foods/${id}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Não foi possível carregar o alimento.");
      const food: Food = { ...data, fetchedAt: Date.now() };
      const unit = food.units.find((u) => u.id === food.defaultUnit) ?? food.units[0];
      const key = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setPlate((p) => [...p, { key, food, unitId: unit.id, qty: unit.defaultQty }]);
      setNewKey(key);
      setSearchOpen(false);
    } catch (e) {
      setAddError(
        e instanceof Error && e.message !== "Failed to fetch"
          ? e.message
          : "Falha de conexão. Tente novamente.",
      );
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_20rem] lg:items-start">
      <section aria-labelledby="prato-titulo" className="min-w-0">
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-border pb-2">
          <h1 id="prato-titulo" className="text-xl font-semibold">
            Seu prato
          </h1>
          <span className="text-sm text-muted">
            {plate.length} {plate.length === 1 ? "item" : "itens"}
          </span>
        </div>

        {notice && (
          <div
            role="alert"
            className="mb-3 flex items-start justify-between gap-3 rounded-md border border-attention-border bg-attention-bg px-3 py-2 text-sm text-attention-fg"
          >
            <p>{notice}</p>
            <button
              type="button"
              onClick={() => setNotice("")}
              aria-label="Fechar aviso"
              className="grid size-8 shrink-0 place-items-center rounded-md hover:bg-bg/40"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )}

        <ul className="grid gap-3">
          {plate.map((item) => (
            <li key={item.key}>
              <ItemCard
                item={item}
                autoFocus={item.key === newKey}
                onChange={(patch) => update(item.key, patch)}
                onRemove={() => setPlate((p) => p.filter((i) => i.key !== item.key))}
              />
            </li>
          ))}
        </ul>

        <div className={plate.length ? "mt-3" : ""}>
          {showSearch ? (
            <FoodSearch
              onPick={add}
              loadingId={loadingId}
              error={addError}
              onCancel={plate.length ? () => setSearchOpen(false) : undefined}
            />
          ) : (
            <button
              type="button"
              className={`${btnPrimary} w-full sm:w-auto`}
              onClick={() => setSearchOpen(true)}
            >
              <span aria-hidden="true" className="text-lg leading-none">
                +
              </span>
              Adicionar alimento
            </button>
          )}
        </div>

        <QuickFoods onPick={add} loadingId={loadingId} error={showSearch ? "" : addError} />
      </section>

      <Summary
        totals={plateTotals(plate)}
        ratio={ratio}
        onRatio={setRatio}
        onClear={
          plate.length
            ? () => confirm("Remover todos os alimentos do prato?") && setPlate(EMPTY)
            : undefined
        }
      />
    </div>
  );
}

function FoodSearch({
  onPick,
  loadingId,
  error,
  onCancel,
}: {
  onPick: (id: string) => void;
  loadingId: string | null;
  error: string;
  onCancel?: () => void;
}) {
  const id = useId();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{
    q: string;
    foods?: FoodSummary[];
    error?: string;
    warning?: string;
  }>({ q: "" });
  const term = q.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/foods/search?q=${encodeURIComponent(term)}`, {
          signal: ctrl.signal,
        });
        const data = await r.json();
        setRes(
          r.ok
            ? { q: term, foods: data.foods, warning: data.warning }
            : { q: term, error: data.error ?? "Erro na busca." },
        );
      } catch {
        if (!ctrl.signal.aborted) setRes({ q: term, error: "Falha de conexão. Tente novamente." });
      }
    }, 300);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);

  const ready = term.length >= 2 && res.q === term;
  const status =
    term.length < 2
      ? "Digite ao menos 2 letras."
      : !ready
        ? "Buscando…"
        : res.error
          ? ""
          : res.foods?.length
            ? `${res.foods.length} resultado${res.foods.length > 1 ? "s" : ""}`
            : `Nenhum alimento encontrado para “${term}”. Tente outro termo ou o nome em inglês.`;

  return (
    <div className="rounded-md border border-border bg-bg">
      <div className="border-b border-border bg-surface p-3">
        <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">
          Buscar alimento
        </label>
        <div className="flex gap-2">
          <input
            id={id}
            type="search"
            autoFocus
            autoComplete="off"
            placeholder="Ex.: arroz, banana, pão francês"
            className={field}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-describedby={`${id}-status`}
          />
          {onCancel && (
            <button type="button" className={btnDefault} onClick={onCancel}>
              Cancelar
            </button>
          )}
        </div>
        <p id={`${id}-status`} role="status" className="mt-1.5 text-xs text-muted">
          {status}
        </p>
      </div>

      {ready && res.warning && (
        <p className="border-b border-border px-3 py-2 text-xs text-muted">{res.warning}</p>
      )}

      {(error || (ready && res.error)) && (
        <p role="alert" className="border-b border-border px-3 py-2 text-sm text-danger">
          {error || res.error}
        </p>
      )}

      {ready && !!res.foods?.length && (
        <ul className="divide-y divide-border">
          {res.foods.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                disabled={!!loadingId}
                onClick={() => onPick(f.id)}
                className="block min-h-11 w-full px-3 py-2.5 text-left transition-colors hover:bg-surface disabled:opacity-60"
              >
                <span className="block text-sm font-semibold">
                  {f.name}
                  {f.brand && <span className="font-normal text-muted"> · {f.brand}</span>}
                  <SourceBadge source={f.source} />
                  {loadingId === f.id && (
                    <span className="font-normal text-muted"> — carregando…</span>
                  )}
                </span>
                <OriginalName name={f.name} original={f.originalName} />
                <span className="mt-0.5 block text-xs text-muted">{f.description}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function ItemCard({
  item,
  autoFocus,
  onChange,
  onRemove,
}: {
  item: PlateItem;
  autoFocus: boolean;
  onChange: (patch: Partial<PlateItem>) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  const { food } = item;
  const m = itemMacros(item);

  return (
    <article aria-labelledby={`${id}-nome`} className="rounded-md border border-border bg-bg p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={`${id}-nome`} className="font-semibold">
            {food.name}
          </h2>
          <OriginalName name={food.name} original={food.originalName} />
          <p className="text-xs text-muted">
            {food.brand}
            {food.source && <SourceBadge source={food.source} />}
          </p>
        </div>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remover ${food.name}`}
          title="Remover"
          className="grid size-11 shrink-0 place-items-center rounded-md border border-transparent text-muted transition-colors hover:border-border hover:text-danger sm:size-9"
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
          </svg>
        </button>
      </div>

      <div className="mt-3 grid grid-cols-[6.5rem_1fr] gap-2">
        <div>
          <label htmlFor={`${id}-qtd`} className="mb-1 block text-xs font-medium text-muted">
            Quantidade
          </label>
          <input
            // remonta ao trocar a unidade para mostrar a quantidade padrão dela
            key={item.unitId}
            id={`${id}-qtd`}
            inputMode="decimal"
            autoComplete="off"
            autoFocus={autoFocus}
            className={field}
            defaultValue={String(item.qty).replace(".", ",")}
            aria-invalid={invalid}
            onChange={(e) => {
              const n = parseNum(e.target.value);
              setInvalid(Number.isNaN(n));
              onChange({ qty: Number.isNaN(n) ? 0 : n });
            }}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor={`${id}-un`} className="mb-1 block text-xs font-medium text-muted">
            Unidade
          </label>
          <select
            id={`${id}-un`}
            className={field}
            value={item.unitId}
            onChange={(e) => {
              const unit = food.units.find((u) => u.id === e.target.value)!;
              setInvalid(false);
              onChange({ unitId: unit.id, qty: unit.defaultQty });
            }}
          >
            {food.units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <MacroGrid m={m} className="mt-3 sm:grid-cols-4" />
    </article>
  );
}

function MacroGrid({ m, className = "" }: { m: Macros; className?: string }) {
  const cells = [
    ["Carboidratos", `${n1(m.carbs)} g`, true],
    ["Proteínas", `${n1(m.protein)} g`, false],
    ["Gorduras", `${n1(m.fat)} g`, false],
    ["Calorias", `${Math.round(m.kcal)} kcal`, false],
  ] as const;
  return (
    <dl
      className={`grid grid-cols-2 gap-px overflow-hidden rounded-md border border-border bg-border ${className}`}
    >
      {cells.map(([label, value, main]) => (
        <div key={label} className="bg-surface px-3 py-2">
          <dt className="text-xs text-muted">{label}</dt>
          <dd
            className={`font-mono text-sm tabular-nums ${main ? "font-semibold text-accent" : ""}`}
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Summary({
  totals,
  ratio,
  onRatio,
  onClear,
}: {
  totals: Macros;
  ratio: number;
  onRatio: (n: number) => void;
  onClear?: () => void;
}) {
  const id = useId();
  const [invalid, setInvalid] = useState(false);
  const raw = rawDose(totals.carbs, ratio);
  const dose = finalDose(totals.carbs, ratio);

  return (
    <aside
      aria-labelledby={`${id}-titulo`}
      className="rounded-md border border-border bg-bg lg:sticky lg:top-20"
    >
      <h2
        id={`${id}-titulo`}
        className="border-b border-border bg-surface px-4 py-3 text-sm font-semibold"
      >
        Resumo do prato
      </h2>

      <div className="grid gap-4 p-4">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-xs text-muted">Total de carboidratos</p>
            <p className="font-mono text-2xl font-semibold tabular-nums">{n1(totals.carbs)} g</p>
          </div>
          <div>
            <p className="text-xs text-muted">Dose bruta</p>
            <p className="font-mono text-2xl tabular-nums">
              {raw.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}{" "}
              UI
            </p>
          </div>
        </div>

        <div
          className="rounded-md border border-accent p-3 text-center"
          aria-live="polite"
          aria-atomic="true"
        >
          <p className="text-xs font-medium text-muted">Dose sugerida (arredondada)</p>
          <p className="font-mono text-4xl font-semibold text-accent tabular-nums">{dose} UI</p>
        </div>

        <MacroGrid m={totals} />

        <div>
          <label htmlFor={`${id}-rel`} className="mb-1 block text-xs font-medium text-muted">
            Relação insulina/carboidrato
          </label>
          <div className="flex items-center gap-2 text-sm">
            <span className="shrink-0">1 UI para</span>
            <input
              id={`${id}-rel`}
              inputMode="decimal"
              autoComplete="off"
              className={`${field} max-w-20 text-center`}
              defaultValue={String(ratio).replace(".", ",")}
              aria-invalid={invalid}
              aria-describedby={`${id}-rel-ajuda`}
              onChange={(e) => {
                const n = parseNum(e.target.value);
                const ok = n > 0 && n <= 200;
                setInvalid(!ok);
                if (ok) onRatio(n);
              }}
            />
            <span className="shrink-0">g de carbo</span>
          </div>
          <p
            id={`${id}-rel-ajuda`}
            className={`mt-1 text-xs ${invalid ? "text-danger" : "text-muted"}`}
          >
            {invalid
              ? "Informe um número entre 0 e 200."
              : "Definida pela sua equipe de saúde. Salva neste aparelho."}
          </p>
        </div>

        <p
          role="note"
          className="rounded-md border border-attention-border bg-attention-bg px-3 py-2 text-sm font-medium text-attention-fg"
        >
          Ferramenta de apoio. Confirme sempre a dose com sua equipe de saúde.
        </p>

        {onClear && (
          <button
            type="button"
            className={`${btn} border-border bg-surface text-danger hover:border-danger`}
            onClick={onClear}
          >
            Limpar prato
          </button>
        )}
      </div>
    </aside>
  );
}

function SourceBadge({ source }: { source: FoodSummary["source"] }) {
  return (
    <span className="ml-2 inline-block rounded-full border border-border px-1.5 align-middle text-[0.6875rem] leading-4 font-medium text-muted">
      {source}
    </span>
  );
}

// Nome em inglês do FatSecret, para conferir a tradução automática.
function OriginalName({ name, original }: { name: string; original?: string }) {
  if (!original || original === name) return null;
  return (
    <span className="block text-xs text-muted">
      Original: <span lang="en">{original}</span>
    </span>
  );
}

// Atalhos dos alimentos mais usados; ids da base local (TACO/IBGE), valores por 100 g.
const QUICK = [
  ["taco-3", "Arroz"],
  ["ibge-6300101", "Arroz refogado"],
  ["taco-561", "Feijão carioca"],
  ["taco-567", "Feijão preto"],
  ["taco-533", "Cuscuz"],
  ["taco-129", "Macaxeira"],
  ["taco-88", "Batata-doce"],
  ["ibge-6400501-2", "Inhame"],
  ["taco-121", "Farinha"],
  ["taco-131", "Farofa"],
] as const;

function QuickFoods({
  onPick,
  loadingId,
  error,
}: {
  onPick: (id: string) => void;
  loadingId: string | null;
  error: string;
}) {
  return (
    <section aria-labelledby="rapidos-titulo" className="mt-6">
      <h2 id="rapidos-titulo" className="text-sm font-semibold">
        Alimentos rápidos
      </h2>
      <p className="mb-2 text-xs text-muted">
        Toque para adicionar 100 g ao prato. Todos já preparados.
      </p>
      <ul className="flex flex-wrap gap-2">
        {QUICK.map(([id, label]) => (
          <li key={id}>
            <button
              type="button"
              onClick={() => onPick(id)}
              disabled={loadingId !== null}
              aria-busy={loadingId === id}
              className="min-h-11 rounded-full border border-border bg-surface px-3 text-sm transition-colors hover:border-accent hover:text-accent disabled:opacity-60 sm:min-h-9"
            >
              <span aria-hidden="true">+ </span>
              {label}
              {loadingId === id && "…"}
            </button>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
