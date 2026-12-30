import { useLayoutEffect, useRef, useState } from "react";
import Foto from "../../Foto.jsx";
import Icone from "../../Icone.jsx";
import "./carrossel.css";

export default function Carrossel({ fichas, acoes }) {
  const trilho = useRef(null);
  const [indice, selecionar] = useState(0);
  const atual = Math.min(indice, fichas.length - 1);
  const total = fichas.length;
  if (indice >= total && indice > 0) selecionar(Math.max(0, total - 1));

  function passo(lista) {
    return lista.children[1].offsetLeft - lista.children[0].offsetLeft;
  }

  function ir(i) {
    const lista = trilho.current;
    if (total > 1) lista.scrollTo({ left: passo(lista) * i });
  }

  useLayoutEffect(() => {
    const lista = trilho.current;
    if (total < 2) return;
    const tamanho = new ResizeObserver(() => {
      const i = Number(lista.dataset.atual);
      lista.scrollTo({ left: passo(lista) * i, behavior: "instant" });
    });
    tamanho.observe(lista);
    return () => tamanho.disconnect();
  }, [total]);

  if (!total) return <p className="no-m">Nenhuma ficha nesta seleção.</p>;
  const inicio = Math.max(0, Math.min(atual - 2, total - 5));
  return (
    <section className="galeria-fichas" aria-label="Fichas" aria-roledescription="carrossel"
      onKeyDown={e => {
        if (!["ArrowLeft", "ArrowRight"].includes(e.key)) return;
        e.preventDefault();
        ir(atual + (e.key === "ArrowRight" ? 1 : -1));
      }}>
      <div ref={trilho} className="trilho-fichas" tabIndex={total > 1 ? 0 : -1}
        data-atual={atual} aria-label="Use as setas ou deslize para navegar" onScroll={e => {
          const lista = e.currentTarget;
          if (total > 1) selecionar(Math.max(0, Math.min(total - 1, Math.round(lista.scrollLeft / passo(lista)))));
        }}>
        {fichas.map((ficha, i) => (
          <div key={ficha.id} className="pagina-ficha" data-ativa={i === atual}
            onClick={i === atual ? undefined : () => ir(i)}>
            <div className="card-ficha-mini" inert={i !== atual}>
              <div className="picture-card-ficha fs-0">
                <img className="img-back" src={import.meta.env.BASE_URL + "fundos/moldura-card-ficha.png"} alt="" />
                <Foto className="picture-in-card" arquivo={ficha.personagemImg} alt="Personagem" />
              </div>
              <div className="rolagem"><h2 className="no-m">{ficha.personagemInfos.nome}</h2></div>
              {acoes(ficha)}
            </div>
          </div>
        ))}
      </div>
      {total > 1 && <div className="galeria-controles">
        <button aria-label="Ficha anterior" disabled={!atual} onClick={() => ir(atual - 1)}><Icone nome="voltar" /></button>
        <div>
          <span aria-live="polite" aria-atomic="true">{atual + 1} de {total}</span>
          <div className="galeria-pontos">
            {fichas.slice(inicio, inicio + 5).map((f, i) =>
              <button key={f.id} aria-label={"Mostrar " + f.personagemInfos.nome}
                aria-current={atual === inicio + i} onClick={() => ir(inicio + i)} />)}
          </div>
        </div>
        <button aria-label="Próxima ficha" disabled={atual === total - 1} onClick={() => ir(atual + 1)}><Icone nome="voltar" /></button>
      </div>}
    </section>
  );
}
