import Gato from "./Gato.jsx";
import "./carregamento.css";

const icones = {
  fichas: <>
    <rect x="12" y="7" width="26" height="33" rx="3" transform="rotate(12 25 24)" />
    <rect x="7" y="6" width="27" height="34" rx="3" fill="var(--cor-fundo-secundario)" />
    <circle cx="20.5" cy="15" r="3.5" />
    <path d="M14 23c1-6 12-6 13 0M13 29h15m-15 5h10" />
  </>,
  campanhas: <>
    <path d="M5 11l13-5 12 5 13-5v31l-13 5-12-5-13 5zM18 6v31m12-26v31" />
    <path d="M9 30q3-11 11-6t16-7" strokeDasharray="2 4" />
    <path d="M34 13l5 5m-5 0 5-5" />
  </>,
  mesa: <path d="M24 3 43 14v21L24 45 5 35V14zM24 3l-12 28h24zM5 14l19 5 19-5M5 35l7-4 12 14 12-14 7 4" />,
  perfil: <>
    <circle cx="24" cy="16" r="9" />
    <path d="M7 41c0-18 34-18 34 0z" />
  </>,
};

export default function Carregamento({ icone, mensagem, compacto = false, parcial = false }) {
  if (!parcial && !compacto) return <div className="espera-gato" role="status"><Gato/><p>{mensagem}</p></div>;
  if (!compacto && ["fichas", "campanhas", "perfil"].includes(icone)) {
    return <div className={"esqueleto esqueleto-" + icone} role="status">
      <p>{mensagem}</p>
      {Array.from({ length: icone === "perfil" ? 1 : 3 }, (_, i) =>
        <div key={i} aria-hidden="true"><span /><span /><span /></div>)}
    </div>;
  }
  return (
    <div className={compacto ? "carregamento compacto" : "carregamento"} role="status">
      <div className="carregamento-simbolo" aria-hidden="true">
        <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinejoin="round" strokeLinecap="round">
          {icones[icone] ?? icones.mesa}
        </svg>
        <span className="carregamento-anel" />
      </div>
      <p>{mensagem}</p>
    </div>
  );
}
