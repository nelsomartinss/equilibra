import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { ThemeToggle } from "@/components/ThemeToggle";
import "./globals.css";

export const metadata: Metadata = {
  title: "Equilibra — contagem de carboidratos e dose de insulina",
  description: "Monte seu prato, some os carboidratos e calcule a dose de insulina da refeição.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#161b22" },
  ],
};

// Aplica o tema antes da pintura para evitar flash.
const themeScript = `try{var t=localStorage.getItem("equilibra:theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      {/* suppressHydrationWarning: extensões (ex.: ColorZilla) injetam atributos no body antes do React */}
      <body
        suppressHydrationWarning
        className="flex min-h-dvh flex-col bg-bg font-sans text-fg antialiased"
      >
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-surface focus:px-3 focus:py-2"
        >
          Pular para o conteúdo
        </a>
        <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
          <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
            <Link href="/" className="flex items-center gap-2.5 rounded-md">
              <svg
                viewBox="0 0 24 24"
                className="size-7 text-accent"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path d="M12 3 4 7v10l8 4 8-4V7z" strokeLinejoin="round" />
                <path d="M4 12h16" />
              </svg>
              <span className="leading-tight">
                <span className="block text-base font-semibold">Equilibra</span>
                <span className="hidden text-xs text-muted sm:block">
                  Carboidratos e dose de insulina
                </span>
              </span>
            </Link>
            <ThemeToggle />
          </div>
        </header>
        {/* flex-1: o conteúdo ocupa a sobra da tela e o rodapé fica sempre no fim */}
        <main id="conteudo" className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
          {children}
        </main>
        <footer className="mt-6 border-t border-border">
          <div className="mx-auto flex max-w-5xl flex-col justify-between gap-3 px-4 py-6 text-xs leading-5 text-muted sm:flex-row">
            <div className="space-y-1">
              <p>Equilibra · Ferramenta de apoio — não substitui orientação médica.</p>
              <p>
                Feito por{" "}
                <a
                  href="https://nelsondev-blue.vercel.app/pt"
                  className="font-medium text-accent hover:underline"
                  target="_blank"
                  rel="noopener"
                >
                  Nelson Martins
                </a>{" "}
                com{" "}
                <span role="img" aria-label="café">
                  ☕
                </span>{" "}
                e <ClaudeIcon />
              </p>
            </div>
            <div className="max-w-md space-y-1 sm:text-right">
              <p>
                Dados nutricionais: TACO — Tabela Brasileira de Composição de Alimentos, 4ª ed.
                (NEPA/Unicamp, 2011); IBGE — POF 2008-2009, Tabelas de Composição Nutricional dos
                Alimentos Consumidos no Brasil.
              </p>
              {/* Trecho oficial do FatSecret: a política proíbe alterar o HTML, por isso vai literal. */}
              <p
                className="[&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:text-fg"
                dangerouslySetInnerHTML={{ __html: FATSECRET_ATTRIBUTION }}
              />
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}

// https://platform.fatsecret.com/attribution
const FATSECRET_ATTRIBUTION = `<!-- Begin fatsecret Platform API HTML Attribution Snippet -->
<a href="https://platform.fatsecret.com">Powered by fatsecret Platform API</a>
<!-- End fatsecret Platform API HTML Attribution Snippet -->`;

// Mesmo ícone do portfólio nelsondev.
function ClaudeIcon() {
  return (
    <span role="img" aria-label="Claude" className="inline-block align-[-2px]">
      <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4">
        <g stroke="#D97757" strokeWidth="2.6" strokeLinecap="round">
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <line key={deg} x1="12" y1="2.5" x2="12" y2="9" transform={`rotate(${deg} 12 12)`} />
          ))}
        </g>
      </svg>
    </span>
  );
}
