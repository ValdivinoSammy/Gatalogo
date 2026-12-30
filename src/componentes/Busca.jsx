import { useRef } from "react";

export default function Busca({ titulo, valor, alterar }) {
  const campo = useRef(null);
  return <label className="busca-animada" data-preenchida={!!valor} title={titulo}>
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
    </svg>
    <input ref={campo} type="search" aria-label={titulo} placeholder={titulo}
      value={valor} onChange={e => alterar(e.target.value)}
      onKeyDown={e => {
        if (e.key === "Escape" && !valor) {
          e.preventDefault();
          campo.current.blur();
        }
      }} />
  </label>;
}
