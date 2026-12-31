import ValorRegra from "../Sistema/ValorRegra.jsx";
import { ContextoTestes } from "../Sistema/ContextoTestes.js";
import { nomeMaestrias } from "../../services/modelos.js";
import itemPadrao from "../../assets/item.svg";
import { ativo, pessoais, visiveis } from "../Sistema/motor.js";
import { Testes } from "../Sistema/Testes.jsx";
import SalvarCopia from "./SalvarCopia.jsx";
import { lerTabelas, secoes } from "../../services/tabelasFicha.js";
import { SeletorTabelas } from "../Ficha/compsFicha/compsFichaCriação/Tabelas.jsx";
import ListaMaestrias from "../Ficha/compsFicha/compsFichaCriação/sobreStatuseMaestria/MaestriasView.jsx";
import Dados from "./Dados/Dados.jsx";
import BarraProgresso from "../BarraDeProgresso/BarraProgresso.jsx";
import { useContext, useEffect, useState } from "react";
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
    className="cp-retrato" alt="" padrao={item ? itemPadrao : undefined} />;
}

function useTabelaMesa(dados, tipo, titulo=secoes[tipo]) {
  const [id, selecionar] = useState(null);
  const tabelas = lerTabelas(dados, tipo);
  const atual = tabelas.find(t => t.id === id) ?? tabelas[0];
  const seletor = tabelas.length > 1 && <SeletorTabelas tabelas={tabelas}
    atual={atual} selecionar={selecionar} titulo={titulo} />;
  return { ...atual, seletor };
}

function Campos({ campos = [], respostas, efeitos }) {
  const testes=useContext(ContextoTestes);
  if (!campos.length) return null;
  return <dl className="cp-numeros">
    {campos.map(c => <div key={c.id}><dt>{c.nome}</dt>
      <dd><ValorRegra campo={efeitos ? c.id : null}>{c.exibir==="calculado" ? testes?.final?.[c.id]??0 : c.tipo === "marca" ? (respostas?.[c.id] ? "Sim" : "Não") : respostas?.[c.id] || "—"}</ValorRegra></dd>
    </div>)}
  </dl>;
}

function Detalhes({ dados, status, recursos, modelo }) {
  const info = dados.personagemInfos;
  const atributos = useTabelaMesa(dados, "atributos");
  const maestrias = useTabelaMesa(dados, "myMaster", nomeMaestrias(modelo));
  const mochila = useTabelaMesa(dados, "inventario");
  const [filtros, setFiltros] = useState({});
  const inventario = mochila.valores;
  const peso = inventario.reduce((soma, item) => soma + item.quantidade * item.peso, 0);
  return (
    <div className="cp-detalhes">
      <dl className="cp-numeros">
        {ativo(modelo,"pessoal") && <div><dt>Idade</dt><dd>{info.idade}</dd></div>}
        {info.exp != null && <div><dt>Nível / EXP</dt><dd>{info.exp}</dd></div>}
        {status.DEF != null && <div><dt>Defesa</dt><dd>{status.DEF}</dd></div>}
        {status.MOV != null && <div><dt>Movimento</dt><dd>{status.MOV} m</dd></div>}
      </dl>
      {modelo && <Campos efeitos campos={pessoais(modelo)} respostas={dados.respostas} />}
      {ativo(modelo,"status") && <Campos efeitos={status===dados.grupos?.status[0].valores} campos={recursos.regras.campos} respostas={recursos.respostas} />}
      {info.descri && <p className="cp-historia">{info.descri}</p>}
      {ativo(modelo,"atributos") && <><h3 className="cp-divisor">Atributos</h3>
      {atributos.seletor}
      <dl className="cp-numeros cp-atributos">
        {atributos.valores.map((a, i) => <div key={i}><dt>{a.nome}</dt><dd><ValorRegra campo={a.id}>{a.valor}</ValorRegra></dd></div>)}
      </dl>
      <Campos campos={atributos.regras.campos} respostas={atributos.respostas} /></>}
      {ativo(modelo,"myMaster") && (maestrias.regras.campos?.length || maestrias.seletor || maestrias.valores.length > 0) && <>
        <h3 className="cp-divisor">{nomeMaestrias(modelo)}</h3>
        {maestrias.seletor}
        <Campos campos={maestrias.regras.campos} respostas={maestrias.respostas} />
        <ListaMaestrias titulo={nomeMaestrias(modelo)} key={maestrias.id} itens={maestrias.valores} filtro={filtros[maestrias.id]}
          filtrar={valor => setFiltros(prev => ({ ...prev, [maestrias.id]: valor }))} />
      </>}
      {ativo(modelo,"inventario") && <><h3 className="cp-divisor">Inventário <span>{inventario.length}</span></h3>
      {mochila.seletor}
      <Campos campos={mochila.regras.campos} respostas={mochila.respostas} />
      {!inventario.length ? <p>Inventário vazio.</p> : <>
        <div className="cp-itens">
          {inventario.map(item => (
            <div key={item.id}>
              <Retrato caminho={item.caminhoImagem} item />
              <div><b>{item.nome}{item.equipado && ativo(modelo,"equipamentos") ? " · Equipado" : ""}</b><br />{item.quantidade} un.{mochila.regras.peso && " · Peso " + item.peso}</div>
            </div>
          ))}
        </div>
        {mochila.regras.peso && <p>Peso total · {Number(peso.toFixed(2))}</p>}
      </>}
      </>}
      {modelo && visiveis(modelo).map(aba => <section key={aba.id}>
        <h3 className="cp-divisor">{aba.nome}</h3>
        {dados.registros[aba.id]?.length ? dados.registros[aba.id].map((linha,i) =>
          <Campos key={linha.id ?? i} campos={aba.campos} respostas={linha} />) : <p>Sem registros.</p>}
      </section>)}
    </div>
  );
}

export function FichaMesa({ sala, atualizar, sistema, modelo, ficha, aliado, expansivel, npc, duplicar, ajustar, vincular, editar, ocupado }) {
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
      <span className="cp-identidade"><strong>{info.nome || "Personagem"}</strong>{!npc && info.cr}</span>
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
      <Testes sistema={!aliado && sala && sistema && ficha.dados.grupos && {...sistema, modelo}}
        instancia={ficha.dados} recolhido={!expandida} atualizar={ficha.minha ? atualizar : null} sala={sala} personagem={ficha.id}
        salvando={ocupado} vincular={ficha.minha ? escolhas => vincular(ficha, escolhas) : null}>
      {(!npc || expandida) && (
        <div className="cp-barras">
          {npc && <p>{info.cr}</p>}
          {!aliado && (npc || ativo(modelo,"status")) && recursos.seletor}
          {(npc || ativo(modelo,"status")) && barras.map(({ id: campo, nome, cor }) => (
            <BarraProgresso key={campo} titulo={nome} cor={cor} campo={campo} status={recursos.valores} ocupado={ocupado}
              aoAjustar={ficha.minha ? delta => ajustar(ficha, campo, delta, recursos.id) : undefined} />
          ))}
          {ficha.minha && <button disabled={ocupado} onClick={() => editar(ficha)}>Editar ficha</button>}
          {npc && ficha.dados.grupos && <button onClick={duplicar} disabled={ocupado}>Duplicar NPC</button>}
          {sala && !npc && ficha.minha && ficha.dados.grupos && modelo && (
            <SalvarCopia {...{ sala, ficha, modelo, ocupado }} />
          )}
        </div>
      )}
      {expandida && !aliado && (
        <Detalhes recursos={recursos} modelo={ficha.dados.grupos ? modelo : ficha.dados.modeloFicha} dados={ficha.dados} status={recursos.valores} />
      )}
      </Testes>
      {expandida && sala && ativo(modelo,"dados") && !npc && !aliado && (ficha.minha || expansivel) && (
        <Dados sala={sala} ficha={ficha.id} leitura={!ficha.minha} />
      )}
    </article>
  );
}
