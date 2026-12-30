import "./barraProgresso.css";

export default function BarraProgresso({ status, campo, aoAjustar, ocupado, titulo, cor }) {
  const nome = titulo ?? (campo === "PV" ? "Vida" : "Mana / Sanidade");
  const atual = Number(status?.[campo]) || 0;
  const max = Number(status?.[campo + "MAX"]) || 0;
  const percentual = max > 0 ? Math.min(100, Math.max(0, atual / max * 100)) : 0;
  const vermelha = campo === "PV" || status?.MMSCOLOR === "red";

  return (
    <div className="barra-recurso">
      <div className="barra-medida">
        <div className="barra-valores"><b>{nome}</b><span>{atual} / {max}</span></div>
        <div className="barra-trilho" role="meter" aria-label={nome}
          aria-valuemin={0} aria-valuemax={100} aria-valuenow={percentual}
          aria-valuetext={atual + " de " + max}>
          <div className={vermelha ? "barra-vida" : "barra-mana"} style={{ width: percentual + "%", background: cor }} />
        </div>
      </div>
      {aoAjustar && <>
        <button type="button" disabled={ocupado || atual <= 0} aria-label={"Reduzir " + nome}
          onClick={() => aoAjustar(-1)}>−</button>
        <button type="button" disabled={ocupado || atual >= max} aria-label={"Aumentar " + nome}
          onClick={() => aoAjustar(1)}>+</button>
      </>}
    </div>
  );
}
