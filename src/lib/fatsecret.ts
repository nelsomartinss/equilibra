import "server-only";
import { NextResponse } from "next/server";

const TOKEN_URL = "https://oauth.fatsecret.com/connect/token";
const API_URL = "https://platform.fatsecret.com/rest";

export class FatSecretError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

// Cache do token na instância do servidor (cada instância serverless mantém o seu).
let cached: { token: string; expiresAt: number } | null = null;

async function getToken(): Promise<string> {
  if (cached && Date.now() < cached.expiresAt) return cached.token;

  const id = process.env.FATSECRET_CLIENT_ID;
  const secret = process.env.FATSECRET_CLIENT_SECRET;
  if (!id || !secret) {
    throw new FatSecretError(
      "Credenciais do FatSecret não configuradas no servidor (FATSECRET_CLIENT_ID/SECRET).",
      500,
    );
  }

  let res: Response;
  try {
    res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "client_credentials",
        scope: process.env.FATSECRET_SCOPE || "basic",
      }),
      cache: "no-store",
    });
  } catch {
    throw new FatSecretError(
      "Não foi possível conectar ao servidor de autenticação do FatSecret.",
      502,
    );
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    if (data.error === "invalid_client") {
      throw new FatSecretError(
        "Credenciais do FatSecret inválidas. Verifique FATSECRET_CLIENT_ID e FATSECRET_CLIENT_SECRET.",
        502,
      );
    }
    if (data.error === "invalid_scope") {
      throw new FatSecretError(
        "Escopo do FatSecret não permitido para esta conta. Verifique FATSECRET_SCOPE.",
        502,
      );
    }
    throw new FatSecretError(
      `Falha ao autenticar no FatSecret (${data.error ?? res.status}).`,
      502,
    );
  }

  // Renova 60 s antes de expirar.
  cached = {
    token: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) - 60) * 1000,
  };
  return cached.token;
}

type ApiError = { error?: { code: number; message: string } };

async function call<T>(
  path: string,
  params: Record<string, string>,
  retried = false,
): Promise<T & ApiError> {
  const url = `${API_URL}/${path}?${new URLSearchParams({ ...params, format: "json" })}`;
  const token = await getToken(); // fora do try: seus erros já têm mensagem própria
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new FatSecretError("Não foi possível conectar à API do FatSecret.", 502);
  }
  const data = (await res.json().catch(() => ({}))) as T & ApiError;
  const code = data.error?.code;

  if ((code === 13 || code === 14) && !retried) {
    cached = null; // token inválido/expirado: renova uma vez
    return call(path, params, true);
  }
  if (code === 21) {
    // O IP detectado vai só para o log do servidor: não é informação para visitantes.
    console.error("FatSecret: IP não autorizado.", data.error?.message);
    throw new FatSecretError(
      "IP do servidor não autorizado no FatSecret. Veja o IP no log do servidor e libere-o em platform.fatsecret.com → API Key → IP Restrictions.",
      403,
    );
  }
  if (!res.ok && !data.error)
    throw new FatSecretError(`API do FatSecret respondeu ${res.status}.`, 502);
  return data;
}

/**
 * Tenta em português do Brasil (region/language exigem plano Premier no FatSecret);
 * se a API recusar, repete sem localização.
 */
let localeSupported = true;

export async function fatsecret<T>(
  path: string,
  params: Record<string, string>,
): Promise<T & ApiError> {
  if (localeSupported) {
    const localized = await call<T>(path, {
      ...params,
      region: "BR",
      language: "pt",
    });
    if (!localized.error) return localized;
  }
  const plain = await call<T>(path, params);
  // Se só funcionou sem localização, para de tentar nesta instância.
  if (!plain.error) localeSupported = false;
  return plain;
}

export function errorResponse(e: unknown) {
  if (e instanceof FatSecretError)
    return NextResponse.json({ error: e.message }, { status: e.status });
  console.error(e);
  return NextResponse.json({ error: "Erro inesperado ao consultar alimentos." }, { status: 500 });
}
