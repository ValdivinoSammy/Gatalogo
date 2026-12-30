import SalvarCopia from "./SalvarCopia.jsx";
import { lerTabelas, secoes } from "../../services/tabelasFicha.js";
import { SeletorTabelas } from "../Ficha/compsFicha/compsFichaCriação/Tabelas.jsx";
import ListaMaestrias from "../Ficha/compsFicha/compsFichaCriação/sobreStatuseMaestria/MaestriasView.jsx";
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

function useTabelaMesa(dados, tipo) {
  const [id, selecionar] = useState(null);
  const tabelas = lerTabelas(dados, tipo);
  const atual = tabelas.find(t => t.id === id) ?? tabelas[0];
  const seletor = tabelas.length > 1 && <SeletorTabelas tabelas={tabelas}
    atual={atual} selecionar={selecionar} titulo={secoes[tipo]} />;
  return { ...atual, seletor };
}

function Campos({ campos = [], respostas }) {
  if (!campos.length) return null;
  return <dl className="cp-numeros">
    {campos.map(c => <div key={c.id}><dt>{c.nome}</dt>
      <dd>{c.tipo === "marca" ? (respostas?.[c.id] ? "Sim" : "Não") : respostas?.[c.id] || "—"}</dd>
    </div>)}
  </dl>;
}

function Detalhes({ dados, status, recursos, modelo }) {
  const info = dados.personagemInfos;
  const atributos = useTabelaMesa(dados, "atributos");
  const maestrias = useTabelaMesa(dados, "myMaster");
  const mochila = useTabelaMesa(dados, "inventario");
  const [filtros, setFiltros] = useState({});
  const inventario = mochila.valores;
  const peso = inventario.reduce((soma, item) => soma + item.quantidade * item.peso, 0);
  return (
    <div className="cp-detalhes">
      <dl className="cp-numeros">
        <div><dt>Idade</dt><dd>{info.idade}</dd></div>
        {info.exp != null && <div><dt>Nível / EXP</dt><dd>{info.exp}</dd></div>}
        {status.DEF != null && <div><dt>Defesa</dt><dd>{status.DEF}</dd></div>}
        {status.MOV != null && <div><dt>Movimento</dt><dd>{status.MOV} m</dd></div>}
      </dl>
      {modelo && <Campos campos={modelo.campos} respostas={dados.respostas} />}
      <Campos campos={recursos.regras.campos} respostas={recursos.respostas} />
      {info.descri && <p className="cp-historia">{info.descri}</p>}
      <h3 className="cp-divisor">Atributos</h3>
      {atributos.seletor}
      <dl className="cp-numeros cp-atributos">
        {atributos.valores.map((a, i) => <div key={i}><dt>{a.nome}</dt><dd>{a.valor}</dd></div>)}
      </dl>
      <Campos campos={atributos.regras.campos} respostas={atributos.respostas} />
      {(maestrias.regras.campos?.length || maestrias.seletor || maestrias.valores.length > 0) && <>
        <h3 className="cp-divisor">Maestrias</h3>
        {maestrias.seletor}
        <Campos campos={maestrias.regras.campos} respostas={maestrias.respostas} />
        <ListaMaestrias key={maestrias.id} itens={maestrias.valores} filtro={filtros[maestrias.id]}
          filtrar={valor => setFiltros(prev => ({ ...prev, [maestrias.id]: valor }))} />
      </>}
      <h3 className="cp-divisor">Inventário <span>{inventario.length}</span></h3>
      {mochila.seletor}
      <Campos campos={mochila.regras.campos} respostas={mochila.respostas} />
      {!inventario.length ? <p>Inventário vazio.</p> : <>
        <div className="cp-itens">
          {inventario.map(item => (
            <div key={item.id}>
              <Retrato caminho={item.caminhoImagem} item />
              <div><b>{item.nome}</b><br />{item.quantidade} un.{mochila.regras.peso && " · Peso " + item.peso}</div>
            </div>
          ))}
        </div>
        {mochila.regras.peso && <p>Peso total · {Number(peso.toFixed(2))}</p>}
      </>}
      {modelo?.abas.map(aba => <section key={aba.id}>
        <h3 className="cp-divisor">{aba.nome}</h3>
        {dados.registros[aba.id]?.length ? dados.registros[aba.id].map((linha,i) =>
          <Campos key={linha.id ?? i} campos={aba.campos} respostas={linha} />) : <p>Sem registros.</p>}
      </section>)}
    </div>
  );
}

export function FichaMesa({ sala, modelo, ficha, aliado, expansivel, npc, ajustar, editar, ocupado }) {
  const [expandida, setExpandida] = useState(!expansivel);
  const recursos = useTabelaMesa(ficha.dados, "status");
  const info = ficha.dados.personagemInfos;
  const regras = ficha.dados.recursos ?? recursos.regras;
  const barras = [{ id: "PV", cor: regras.corVida }, ...(regras.barras ??
    (recursos.valores?.MMSMAX != null ? [{ id: "MMS" }] : []))];
  const jogador = expansivel && !ficha.minha && ficha.dados.jogador;
  const titulo = (
    <>
      {!aliado && <Retrato caminho={ficha.foto} />}
      <span className="cp-identidade"><strong>{info.nome}</strong>{!npc && info.cr}</span>
      {jogador && (
        <span className="cp-jogador">
          <Retrato caminho={jogador.foto} />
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
          {!aliado && recursos.seletor}
          {barras.map(({ id: campo, nome, cor }) => (
            <BarraProgresso key={campo} titulo={nome} cor={cor} campo={campo} status={recursos.valores} ocupado={ocupado}
              aoAjustar={ficha.minha ? delta => ajustar(ficha, campo, delta, recursos.id) : undefined} />
          ))}
          {ficha.minha && <button disabled={ocupado} onClick={() => editar(ficha)}>Editar ficha</button>}
          {sala && ficha.minha && ficha.dados.grupos && modelo && (
            <SalvarCopia {...{ sala, ficha, modelo, ocupado }} />
          )}
        </div>
      )}
      {expandida && !aliado && <Detalhes recursos={recursos} modelo={ficha.dados.grupos ? modelo : ficha.dados.modeloFicha} dados={ficha.dados} status={recursos.valores} />}
      {expandida && sala && !npc && !aliado && (ficha.minha || expansivel) && (
        <Dados sala={sala} ficha={ficha.id} leitura={!ficha.minha} />
      )}
    </article>
  );
}
