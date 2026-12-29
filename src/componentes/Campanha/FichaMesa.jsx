import Dados from "./Dados/Dados.jsx";
import BarraProgresso from "../BarraDeProgresso/BarraProgresso.jsx";
import { useEffect, useState } from "react";
import { carregarFoto } from "../../services/banco.js";
import Foto from "../Foto.jsx";

export function Retrato({ caminho, item = false }) {
  const [foto, setFoto] = useState(null);
  useEffect(() => {
    if (!caminho) return;
    let ativo = true;
    carregarFoto(caminho).then(arquivo => {
      if (ativo) setFoto({ caminho, arquivo });
    });
    return () => { ativo = false; };
  }, [caminho]);
  return <Foto arquivo={foto?.caminho === caminho ? foto?.arquivo : null}
    className="cp-retrato" alt="" padrao={item ? import.meta.env.BASE_URL + "Gato_semLogo.png" : undefined} />;
}

function Detalhes({ dados }) {
  const { personagemInfos: info, atributos = [], status, myMaster = [], inventario = [] } = dados;
  const peso = inventario.reduce((soma, item) => soma + item.quantidade * item.peso, 0);
  return (
    <div className="cp-detalhes">
      <dl className="cp-numeros">
        <div><dt>Idade</dt><dd>{info.idade}</dd></div>
        <div><dt>Nível / EXP</dt><dd>{info.exp}</dd></div>
        <div><dt>Defesa</dt><dd>{status.DEF}</dd></div>
        <div><dt>Movimento</dt><dd>{status.MOV}</dd></div>
      </dl>
      {info.descri && <p className="cp-historia">{info.descri}</p>}
      <h3 className="cp-divisor">Atributos</h3>
      <dl className="cp-numeros cp-atributos">
        {atributos.map((a, i) => <div key={i}><dt>{a.nome}</dt><dd>{a.valor}</dd></div>)}
      </dl>
      {myMaster.length > 0 && <>
        <h3 className="cp-divisor">Maestrias</h3>
        <dl className="cp-maestrias">
          {myMaster.map(m => <div key={m.id}><dt>{m.nome}</dt><dd>{Number(m.bonus) > 0 && "+"}{m.bonus}</dd></div>)}
        </dl>
      </>}
      <h3 className="cp-divisor">Inventário <span>{inventario.length}</span></h3>
      {!inventario.length ? <p>Inventário vazio.</p> : <>
        <div className="cp-itens">
          {inventario.map(item => (
            <div key={item.id}>
              <Retrato caminho={item.caminhoImagem} item />
              <div><b>{item.nome}</b><br />{item.quantidade} un. · Peso {item.peso}</div>
            </div>
          ))}
        </div>
        <p>Peso total · {Number(peso.toFixed(2))}</p>
      </>}
    </div>
  );
}

export function FichaMesa({ sala, ficha, aliado, expansivel, npc, ajustar, editar, ocupado }) {
  const [expandida, setExpandida] = useState(!expansivel);
  const info = ficha.dados.personagemInfos;
  const jogador = expansivel && !ficha.minha && ficha.dados.jogador;
  const titulo = (
    <>
      {!aliado && <Retrato caminho={ficha.foto} />}
      <span className="cp-identidade"><strong>{info.nome}</strong>{!npc && info.cr}</span>
      {jogador && (
        <span className="cp-jogador">
          {jogador.foto ? <Retrato caminho={jogador.foto} /> :
            <span className="cp-inicial" aria-hidden="true">{jogador.nome?.trim()[0]?.toUpperCase() || "?"}</span>}
          <span><small>Jogador</small>{jogador.nome?.trim() || "Sem nome de exibição"}</span>
        </span>
      )}
      {expansivel && <span className="cp-seta" aria-hidden="true">⌄</span>}
    </>
  );
  return (
    <article className={"cp-painel cp-ficha" + (npc ? " cp-npc" : "")}>
      {expansivel ? (
        <button className="cp-cabeca" aria-expanded={expandida} onClick={() => setExpandida(!expandida)}>
          {titulo}
        </button>
      ) : <div className="cp-cabeca">{titulo}</div>}
      {(!npc || expandida) && (
        <div className="cp-barras">
          {npc && <p>{info.cr}</p>}
          {["PV", "MMS"].map(campo => (
            <BarraProgresso key={campo} campo={campo} status={ficha.dados.status} ocupado={ocupado}
              aoAjustar={ficha.minha ? delta => ajustar(ficha, campo, delta) : undefined} />
          ))}
          {ficha.minha && <button disabled={ocupado} onClick={() => editar(ficha)}>Editar ficha</button>}
        </div>
      )}
      {expandida && !aliado && <Detalhes dados={ficha.dados} />}
      {expandida && sala && !npc && !aliado && (ficha.minha || expansivel) && (
        <Dados sala={sala} ficha={ficha.id} leitura={!ficha.minha} />
      )}
    </article>
  );
}
