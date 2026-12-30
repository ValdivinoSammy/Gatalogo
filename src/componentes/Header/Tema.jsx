import { trocarTema } from "../movimento.js";
import { flushSync } from "react-dom";
import { useState } from "react";

export default function Tema() {
  const [escuro, setEscuro] = useState(document.documentElement.dataset.tema === "escuro");

  function alternar() {
    const tema = escuro ? "claro" : "escuro";
    trocarTema(() => {
      document.documentElement.dataset.tema = tema;
      flushSync(() => setEscuro(!escuro));
    });
    try {
      localStorage.setItem("gatalogo:tema", tema);
    } catch {
      // A troca ainda funciona quando o navegador bloqueia o armazenamento.
    }
  }

  return (
    <button type="button" role="switch" aria-checked={escuro} aria-label="Tema escuro"
      title={escuro ? "Ativar tema claro" : "Ativar tema escuro"} className="tema-atalho" onClick={alternar}>
      <span aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          {escuro ? <path d="M21 14a9.5 9.5 0 0 1-11-11A9.5 9.5 0 1 0 21 14Z" /> : <>
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" />
          </>}
        </svg>
      </span>
    </button>
  );
}
