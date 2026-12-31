import { useContext } from "react";
import { ContextoTestes } from "../Sistema/ContextoTestes.js";
import ValorRegra from "../Sistema/ValorRegra.jsx";
import "./barraProgresso.css";

export default function BarraProgresso({ status, campo, aoAjustar, ocupado, titulo, cor }) {
  const nome = titulo ?? (campo === "PV" ? "Vida" : "Mana / Sanidade");
  const painel = useContext(ContextoTestes);
  const principal = painel && painel.status === status;
  const base = Number(status?.[campo]) || 0;
  const limite = Number(status?.[campo+"MAX"]) || 0;
  const atual = principal ? Number(painel.final[campo] ?? base) : base;
  const max = principal ? Number(painel.final[campo+"MAX"] ?? limite) : limite;
  const percentual = max > 0 ? Math.min(100, Math.max(0, atual / max * 100)) : 0;
  const vermelha = campo === "PV" || status?.MMSCOLOR === "red";

  return (
    <div className="barra-recurso">
      <div className="barra-medida">
        <div className="barra-valores"><b>{nome}</b><span className="valores-recurso">
          <ValorRegra campo={principal ? campo : null}>{atual}</ValorRegra> / <ValorRegra campo={principal ? campo+"MAX" : null}>{max}</ValorRegra>
        </span></div>
        <div className="barra-trilho" role="meter" aria-label={nome}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual}
          aria-valuetext={atual + " de " + max}>
          <div className={vermelha ? "barra-vida" : "barra-mana"} style={{ width: percentual + "%", background: cor }} />
        </div>
      </div>
      {aoAjustar && <>
        <button type="button" disabled={ocupado || base <= 0} aria-label={"Reduzir " + nome}
          onClick={() => aoAjustar(-1)}>−</button>
        <button type="button" disabled={ocupado || base >= limite} aria-label={"Aumentar " + nome}
          onClick={() => aoAjustar(1)}>+</button>
      </>}
    </div>
  );
}
