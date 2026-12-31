import Ajuda from "../../Sistema/Ajuda.jsx";
import "./dados.css";
import { useEffect, useRef, useState } from "react";
import { desenhar, separarDados } from "./geometria.js";
import { formula } from "./rolagens.js";

export function Detalhamento({ resultado, historico = false }) {
  const { dados, valores, bonus, total } = resultado;
  const maior = Math.max(...valores);
  const vencedores = dados.filter((_, i) => valores[i] === maior);
  const tipos = [...new Set(vencedores)].map(d => "D" + d).join(" e ");
  const maximos = [...new Set(dados.filter((d, i) => valores[i] === d))];
  const modificador = bonus ? (bonus > 0 ? " + " : " − ") + Math.abs(bonus) : "";

  return (
    <>
      {maximos.length > 0 && <div className="dados-maximo">
        <span aria-hidden="true">✦</span> Máximo natural · {maximos.map(d => "D" + d).join(", ")}
      </div>}
      <div className="dados-placar">
        <div className="dados-total">
          <span>Total</span>
          <strong>{total}</strong>
          {historico && <small>{formula(dados, bonus)}</small>}
          {!historico && <small>{bonus ? (total - bonus) + modificador : "Soma dos dados"}</small>}
        </div>
        <div className="dados-maior">
          <span>{historico ? "Maior dado" : <Ajuda tema="rolagens" termo passo="maior" texto="Maior dado"/>}</span>
          <strong>{maior + bonus}</strong>
          <small>{tipos} · {maior}{modificador}{vencedores.length > 1 && " (empate)"}</small>
        </div>
      </div>
      <details className="dados-detalhe">
        <summary>Ver dados individuais</summary>
        <div>
          {dados.map((d, i) => (
            <span key={i} className={valores[i] === d ? "face-maxima" : ""}>
              D{d} <b>{valores[i]}</b>{valores[i] === d && " ✦"}
            </span>
          ))}
        </div>
        {bonus !== 0 && <p>Modificador {modificador}</p>}
        {dados.includes(100) && <p>D100 · Dezenas e unidades. 00 e 0 valem 100.</p>}
      </details>
    </>
  );
}

export default function Resultado({ resultado, fechar }) {
  const dialogo = useRef(null);
  const tela = useRef(null);
  const [pronto, setPronto] = useState(false);
  const [pagina, setPagina] = useState(0);
  const dados = separarDados(resultado);
  const paginas = Math.ceil(dados.length / 12);
  useEffect(() => {
    const el = dialogo.current;
    el.showModal();
    return () => el.close();
  }, []);

  useEffect(() => {
    const canvas = tela.current;
    const ctx = canvas.getContext("2d");
    const lote = separarDados(resultado).slice(pagina*12, pagina*12+12);
    const colunas = Math.min(lote.length, 4);
    const linhas = Math.ceil(lote.length / colunas);
    const escala = 3;
    canvas.width = colunas * 104 * escala;
    canvas.height = linhas * 104 * escala;
    canvas.style.width = Math.min(100, colunas * 35) + "%";
    const reduzir = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const animar = !pagina && !pronto && !reduzir;
    const celebrar = pronto && !reduzir && lote.some(d => d.maximo);
    const inicio = performance.now();
    let frame;
    function pintar(agora) {
      const tempo = Math.max(0, agora - inicio);
      const t = animar ? Math.min(1, tempo / 1450) : 1;
      const efeito = celebrar ? tempo / 1150 : 1;
      ctx.clearRect(0,0,canvas.width,canvas.height);
      lote.forEach((dado,i) => {
        const linha = Math.floor(i / colunas);
        const faltam = Math.max(0, (linha+1)*colunas - lote.length);
        ctx.save();
        ctx.scale(escala,escala);
        ctx.translate((i % colunas + faltam/2)*104,linha*104);
        desenhar(ctx,dado,t,i,efeito);
        ctx.restore();
      });
      if (t < 1 || celebrar) frame = requestAnimationFrame(pintar);
      else if (!pronto) setPronto(true);
    }
    frame = requestAnimationFrame(pintar);
    return () => cancelAnimationFrame(frame);
  }, [resultado,pagina,pronto]);

  return (
    <dialog ref={dialogo} className="dados-resultado" onCancel={fechar} aria-label="Resultado da rolagem">
      <h3>{resultado.nome}</h3>
      <p className="dados-formula">{formula(resultado.dados, resultado.bonus)}</p>
      <canvas ref={tela} aria-hidden="true" />
      {pronto && paginas > 1 && <div className="dados-linha">
        <button className="cp-claro" disabled={!pagina} onClick={() => setPagina(pagina-1)}>Anterior</button>
        {pagina+1} / {paginas}
        <button className="cp-claro" disabled={pagina+1 >= paginas} onClick={() => setPagina(pagina+1)}>Próxima</button>
      </div>}
      <div role="status" className="dados-revelacao">
        {pronto ? <Detalhamento resultado={resultado} /> : "Rolando dados…"}
      </div>
      <button onClick={pronto ? fechar : () => setPronto(true)}>{pronto ? "Concluir" : "Pular animação"}</button>
    </dialog>
  );
}
