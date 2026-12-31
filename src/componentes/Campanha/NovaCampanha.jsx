import Termo from "../Sistema/Termo.jsx";
import { abrirPeloBotao, useDeslize } from "../movimento.js";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";
import { servidor } from "../Sistema/estudio.js";
import Icone from "../Icone.jsx";
import "./modeloSala.css";
import "./novaCampanha.css";

const EditorModelo = lazy(() => import("../Sistema/EditorModelo.jsx"));

function Escolha({ titulo, personalizado, mudar }) {
    const deslize = useDeslize();
  return <fieldset className="nc-escolha" ref={deslize}>
    <legend>{titulo}</legend>
    {[false, true].map(op => <button key={String(op)} type="button"
      aria-pressed={op === personalizado} onClick={() => mudar(op)}>
      {op ? "Personalizado" : "Base"}
    </button>)}
  </fieldset>;
}

export default function NovaCampanha({ abrir, voltar }) {
  const [sistema, definirSistema] = useState(false);
  const [modelos, listar] = useState([]);
  const [base, definirBase] = useState(null);
  const [id, selecionar] = useState("");
  const [previa, mostrar] = useState(false);
  const [erro, avisar] = useState("");
  const [ocupado, bloquear] = useState(false);
  const janela = useRef(null);
  const modelo = sistema ? modelos.find(m => m.id === id)?.modelo : base;

  useEffect(() => {
    let ativo = true;
    Promise.all([resultado(obterCliente().rpc("modelo_base")), servidor("listar").then(itens=>(itens??[]).filter(i=>i.meu && i.tipo==="sistema")).catch(e=>{if(e.code==="PGRST202") return []; throw e;})])
      .then(([padrao, lista]) => {
        if (!ativo) return;
        definirBase(padrao);
        listar(lista);
        selecionar(lista[0]?.id ?? "");
      }).catch(() => { if (ativo) avisar("Não foi possível carregar os modelos. Reabra a criação da campanha."); });
    return () => { ativo = false; };
  }, []);

  async function criar(e) {
    e.preventDefault();
    if (ocupado || !modelo) return;
    const campos = new FormData(e.currentTarget);
    const titulo = campos.get("nome").trim();
    if (!titulo) return avisar("Dê um nome à campanha.");
    bloquear(true);
    try {
      abrir(await resultado(obterCliente().rpc(sistema ? "campanha_sistema" : "criar_campanha", {
        titulo, descricao: campos.get("descricao").trim(),
        ...(sistema ? {obra:id} : {sistema_nome:"Base",instrucoes:"",modelo_id:null}),
      })));
    } catch {
      avisar("Não foi possível criar a campanha. Confira sua conexão e o modelo escolhido.");
      bloquear(false);
    }
  }

  return <>
    <button className="cp-link" disabled={ocupado} onClick={voltar}><Icone nome="voltar" /> Minhas campanhas</button>
    <form className="nc-form" onSubmit={criar}>
      <section className="cp-painel">
        <h2 className="cp-divisor">A aventura</h2>
        <label>Nome da campanha<input name="nome" required maxLength={80} placeholder="Ex. As ruínas de Eldora" /></label>
        <label>Introdução<textarea name="descricao" rows={5} maxLength={6000} placeholder="Apresente o cenário aos jogadores…" /></label>
        <Escolha titulo="Sistema" personalizado={sistema} mudar={definirSistema} />
        {sistema && base && (modelos.length ? <label>Meus sistemas
          <select value={id} onChange={e=>selecionar(e.target.value)}>
            {modelos.map(m=><option key={m.id} value={m.id}>{m.nome} · v0.{m.versao}</option>)}
          </select></label> : <p>Crie ou importe um sistema na aba Sistema.</p>)}
      </section>
      <section className="cp-painel">
        <h2 className="cp-divisor">Ficha dos jogadores</h2>
        {!base && !erro && <p>Buscando sistemas…</p>}
        {modelo && <div className="nc-resumo">
          <h3>{modelo.nome}</h3>
          {(!modelo.ativos || modelo.ativos.includes("atributos")) && <p>{modelo.grupos.atributos[0].valores.map(a => a.nome).join(" · ")}</p>}
          <p>{modelo.livre ? <>Jogadores podem criar <Termo tema="tabelas" passo="proprias" texto="tabelas próprias"/>.</> : <>O <strong>mestre</strong> define as tabelas.</>}</p>
          <button type="button" className="cp-claro" onClick={e => { mostrar(true); abrirPeloBotao(janela.current, e.currentTarget); }}>Ver prévia da ficha</button>
        </div>}
        <p>A campanha usa uma <strong>cópia do modelo</strong>. Você controla a <Termo tema="tabelas" passo="visibilidade" texto="visibilidade das tabelas"/> durante a sessão.</p>
        {erro && <p role="alert">{erro}</p>}
        <button disabled={!modelo || ocupado}>{ocupado ? "Criando…" : "Criar campanha"}</button>
      </section>
    </form>
    <dialog className="mt-dialogo mt-previa" ref={janela} onClose={() => mostrar(false)} aria-label="Prévia da ficha">
      {previa && <Suspense fallback="Carregando prévia…">
        <EditorModelo inicial={modelo} jogador voltar={() => janela.current.close()} />
      </Suspense>}
    </dialog>
  </>;
}
