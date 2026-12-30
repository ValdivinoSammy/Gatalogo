import { useRef, useState } from "react";

const duracao = 950;

export default function Segurar({ confirmar, disabled, className = "", direto = false, icone }) {
  const inicio = useRef(null);
  const [ativo, mudar] = useState(false);
  const [ocupado, bloquear] = useState(false);

  function iniciar(chave) {
    if (inicio.current || ocupado || disabled) return;
    inicio.current = { chave, tempo: performance.now() };
    mudar(true);
  }

  function cancelar() {
    inicio.current = null;
    mudar(false);
  }

  async function soltar(e, chave) {
    if (inicio.current?.chave !== chave) return;
    const tempo = performance.now() - inicio.current.tempo;
    cancelar();
    if (tempo < duracao || disabled || ocupado || (!direto && !e.currentTarget.closest("dialog[open]"))) return;
    bloquear(true);
    try { await confirmar(); } finally { bloquear(false); }
  }

  return <button type="button" className={"segurar " + className} disabled={disabled || ocupado}
    title="Segure por um segundo e solte para confirmar. No teclado, use Espaço ou Enter."
    style={{ "--duracao": duracao + "ms" }} data-ativo={ativo}
    onContextMenu={e => e.preventDefault()} onBlur={cancelar} onLostPointerCapture={cancelar} onPointerCancel={cancelar}
    onPointerDown={e => {
      if (!e.isPrimary || e.button !== 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      iniciar(e.pointerId);
    }}
    onPointerMove={e => {
      if (inicio.current?.chave !== e.pointerId) return;
      const r = e.currentTarget.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cancelar();
    }}
    onPointerUp={e => soltar(e, e.pointerId)}
    onKeyDown={e => {
      if (e.key !== " " && e.key !== "Enter") return;
      e.preventDefault();
      if (!e.repeat) iniciar(e.key);
    }}
    onKeyUp={e => soltar(e, e.key)}>
    {icone}
    <span>{ocupado || disabled ? "Excluindo…" : "Segure para excluir"}</span>
  </button>;
}
