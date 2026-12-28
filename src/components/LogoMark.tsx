/**
 * Marca do Equilibra: uma balança de cozinha dentro de uma janela de terminal (mesmo desenho de src/app/icon.svg).
 * A janela usa a cor do texto e os detalhes a cor de fundo, então a marca se inverte entre claro e escuro.
 */
export function LogoMark({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 text-fg ${className}`}
    >
      <rect x="1" y="2.5" width="30" height="27" rx="5" fill="currentColor" />
      <g fill="var(--bg)">
        <circle cx="6" cy="7" r="1.25" />
        <circle cx="10" cy="7" r="1.25" />
        <circle cx="14" cy="7" r="1.25" />
        <path d="M18.2 13.2a2.8 2.5 0 0 1 5.6 0z" />
        <circle cx="21" cy="21.2" r="0.7" />
      </g>
      <g stroke="var(--bg)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 15.5 8.5 18.75 5 22" strokeWidth="2" />
        <path d="M15 13.6h12l-1.2 1.4h-9.6z" strokeWidth="1.2" />
        <path d="M21 10.6q.2-.9 1-1.2M18.75 15.2v1.3M23.25 15.2v1.3" strokeWidth="1" />
        <path d="M17.2 16.6h7.6l1.4 8.9H15.8z" strokeWidth="1.4" />
        <circle cx="21" cy="21.2" r="2.5" strokeWidth="1.1" />
        <path d="M21 21.2l1.3-1.3M15.2 27h11.6" strokeWidth="1.1" />
      </g>
    </svg>
  );
}
