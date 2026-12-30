import { useDeslize } from "../movimento.js";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";
import { listarModelos } from "../../services/modelosBanco.js";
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
  const [personalizado, personalizar] = useState(false);
  const [modelos, listar] = useState([]);
  const [base, definirBase] = useState(null);
  const [id, selecionar] = useState("");
  const [previa, mostrar] = useState(false);
  const [erro, avisar] = useState("");
  const [ocupado, bloquear] = useState(false);
  const janela = useRef(null);
  const modelo = personalizado ? modelos.find(m => m.id === id) : base;

  useEffect(() => {
    let ativo = true;
    Promise.all([resultado(obterCliente().rpc("modelo_base")), listarModelos()])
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
    const sistema_nome = sistema ? campos.get("sistema").trim() : "Base";
    const instrucoes = sistema ? campos.get("regras").trim() : "";
    if (!titulo || !sistema_nome || (sistema && !instrucoes)) return avisar("Preencha os nomes e as regras do sistema.");
    bloquear(true);
    try {
      abrir(await resultado(obterCliente().rpc("criar_campanha", {
        titulo, descricao: campos.get("descricao").trim(), sistema_nome, instrucoes, modelo_id: modelo.id ?? null,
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
        <div hidden={!sistema}>
          <label>Nome do sistema<input name="sistema" required={sistema} maxLength={80} /></label>
          <label>Regras do sistema<textarea name="regras" required={sistema} rows={5} maxLength={12000}
            placeholder="Descreva os testes, a distribuição de pontos e as regras da mesa." /></label>
        </div>
        {!sistema && <p>Use as rolagens e os recursos padrão do Gatálogo.</p>}
      </section>
      <section className="cp-painel">
        <h2 className="cp-divisor">Ficha dos jogadores</h2>
        <Escolha titulo="Modelo de ficha" personalizado={personalizado} mudar={personalizar} />
        {!base && !erro && <p>Buscando modelos…</p>}
        {personalizado && base && (modelos.length ? <label>Meus modelos
          <select value={id} onChange={e => selecionar(e.target.value)}>
            {modelos.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select></label> : <p>Crie primeiro um modelo em Sistemas ou escolha a ficha base.</p>)}
        {modelo && <div className="nc-resumo">
          <h3>{modelo.nome}</h3>
          <p>{modelo.grupos.atributos[0].valores.map(a => a.nome).join(" · ")}</p>
          <p>{modelo.livre ? "Jogadores podem criar tabelas próprias." : "O mestre define as tabelas."}</p>
          <button type="button" className="cp-claro" onClick={() => { mostrar(true); janela.current.showModal(); }}>Ver prévia da ficha</button>
        </div>}
        <p>A campanha usa uma cópia fixa do modelo. Você poderá controlar a visibilidade das tabelas durante a sessão.</p>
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
