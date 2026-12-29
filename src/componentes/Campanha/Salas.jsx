import Dados from "./Dados/Dados.jsx";
import Historico from "./Dados/Historico.jsx";
import Carregamento from "../Carregamento.jsx";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { bancoDeFichas, carregarFoto, carregarInventario, mensagemBanco, resultado } from "../../services/banco.js";
import { FichaContext } from "../../contexts/FichaContext.jsx";
import FichaCriacao from "../Ficha/compsFicha/FichaCriacao.jsx";
import { FichaMesa, Retrato } from "./FichaMesa.jsx";
import "./salas.css";

function Convite({ sala }) {
  const codigo = sala.convite;
  const janela = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState("");

  async function enviar(evento) {
    evento.preventDefault();
    const email = evento.currentTarget.elements.email.value.trim();
    setEnviando(true);
    setErro("");
    try {
      await resultado(obterCliente().rpc("convidar_amigo", { sala: sala.id, email_destino: email }));
      setEnviado(true);
    } catch (e) {
      setErro(mensagemBanco(e));
    } finally {
      setEnviando(false);
    }
  }

  const [texto, setTexto] = useState("Copiar convite");
  return (
    <div className="cp-convite">
      <code>{codigo}</code>
      <button className="cp-claro" onClick={async () => {
        try {
          await navigator.clipboard.writeText(codigo);
          setTexto("Copiado!");
        } catch {
          setTexto("Selecione o código acima");
        }
      }}>{texto}</button>
      <button onClick={() => {
        setErro("");
        setEnviado(false);
        janela.current.showModal();
        janela.current.querySelector("input")?.focus();
      }}>Convidar amigo</button>
      <dialog className="convites-modal" ref={janela} aria-labelledby="titulo-convidar"
        onCancel={e => { if (enviando) e.preventDefault(); }}>
        <div className="convites-topo">
          <h2 id="titulo-convidar">Convidar amigo</h2>
          <button disabled={enviando} aria-label="Fechar convite" onClick={() => janela.current.close()}>×</button>
        </div>
        <p>Campanha · <strong>{sala.nome}</strong></p>
        {enviado ? <>
          <p role="status">Se a conta estiver confirmada e ainda não participar da campanha, o convite aparecerá no sino do jogador.</p>
          <button onClick={() => janela.current.close()}>Concluir</button>
        </> : <form onSubmit={enviar}>
          <label htmlFor="convite-email">E-mail do jogador</label>
          <input id="convite-email" type="email" name="email" maxLength={254} required
            autoComplete="off" placeholder="nome@exemplo.com" disabled={enviando} />
          <p>O convite chega pelo sino do Gatálogo.</p>
          {erro && <p role="alert">{erro}</p>}
          <button disabled={enviando}>{enviando ? "Enviando…" : "Enviar convite"}</button>
        </form>}
      </dialog>
    </div>
  );
}

function ColecoesNPC({ colecoes, vinculadas, executar, ocupado, sala, usuarioId }) {
  const [selecao, setSelecao] = useState("");
  const colecao = colecoes.find(item => item.id === selecao);
  const presentes = new Set(vinculadas.map(f => f.id));
  const novas = colecao?.fichaIds.filter(id => !presentes.has(id)) ?? [];

  function adicionar() {
    if (!novas.length) return;
    executar(async banco => {
      const registros = novas.map(ficha_id => ({ sala_id: sala.id, dono: usuarioId, ficha_id }));
      await resultado(banco.from("sala_npcs").upsert(registros, {
        onConflict: "sala_id,ficha_id", ignoreDuplicates: true,
      }));
    });
  }

  return (
    <div className="cp-colecao-npcs">
      <strong>Adicionar por coleção</strong>
      <select aria-label="Coleção de NPCs e monstros" value={selecao}
        disabled={ocupado} onChange={e => setSelecao(e.target.value)}>
        <option value="">Escolha uma coleção</option>
        {colecoes.map(item => (
          <option key={item.id} value={item.id}>{item.nome} ({item.fichaIds.length})</option>
        ))}
      </select>
      {colecao && (novas.length ? (
        <button disabled={ocupado} onClick={adicionar}>
          Adicionar {novas.length} {novas.length === 1 ? "ficha" : "fichas"}
        </button>
      ) : (
        <p role="status">{colecao.fichaIds.length
          ? "Todas as fichas já estão na campanha." : "Esta coleção está vazia."}</p>
      ))}
    </div>
  );
}

function Vinculos({ mestre, vinculadas, executar, ocupado, sala, usuarioId }) {
  const [colecoes, setColecoes] = useState([]);
  const [lista, setLista] = useState(null);
  const [buscando, setBuscando] = useState(false);
  const [aberto, setAberto] = useState(false);

  function escolher() {
    if (aberto) return setAberto(false);
    setBuscando(true);
    executar(async banco => {
      const [fichas, grupos] = await Promise.all([
        resultado(banco.from("fichas").select("id,dados->personagemInfos->>nome,foto")
          .eq("dono", usuarioId).order("atualizada_em", { ascending: false })),
        mestre ? bancoDeFichas(usuarioId).listarColecoes() : [],
      ]);
      setColecoes(grupos.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      setLista(fichas);
      setAberto(true);
    }).finally(() => setBuscando(false));
  }

  function vincular(id, marcado) {
    executar(async banco => {
      const tabela = banco.from(mestre ? "sala_npcs" : "sala_fichas");
      const dados = { sala_id: sala.id, ficha_id: id, [mestre ? "dono" : "jogador"]: usuarioId };
      await resultado(marcado ? tabela.insert(dados) : tabela.delete().match(dados));
    });
  }

  return (
    <section className="cp-vinculos">
      <button disabled={ocupado} aria-expanded={aberto} onClick={escolher}>
        {aberto ? "Concluir seleção" : mestre ? "＋ Gerenciar NPCs e monstros" : "Escolher minhas fichas"}
      </button>
      {buscando && !aberto && <Carregamento compacto icone="fichas" mensagem="Buscando suas fichas…" />}
      {aberto && <div className="cp-painel">
        <p>{mestre ? "Só você verá estas fichas." : "O mestre verá a ficha completa. Aliados verão nome, classe e barras."}</p>
        {mestre && colecoes.length > 0 && (
          <ColecoesNPC {...{ colecoes, vinculadas, executar, ocupado, sala, usuarioId }} />
        )}
        {!lista.length && <p>Crie uma ficha em RPG → Fichas para adicioná-la aqui.</p>}
        {lista.map(item => (
          <label key={item.id}>
            <input type="checkbox" checked={vinculadas.some(f => f.id === item.id)} disabled={ocupado}
              onChange={e => vincular(item.id, e.target.checked)} />
            <Retrato caminho={item.foto} />{item.nome || "Sem nome"}
          </label>
        ))}
      </div>}
    </section>
  );
}

function SaidaCampanha({ sala, mestre, usuarioId, voltar, ocupado }) {
  const janela = useRef(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");
  const titulo = mestre ? "Excluir campanha" : "Sair da campanha";

  async function confirmar() {
    if (enviando) return;
    setEnviando(true);
    setErro("");
    try {
      const banco = obterCliente();
      const pedido = mestre
        ? banco.from("salas").delete().eq("id", sala.id).eq("mestre", usuarioId)
        : banco.from("sala_membros").delete().eq("sala_id", sala.id).eq("jogador", usuarioId);
      await resultado(pedido);
      voltar();
    } catch (e) {
      setErro(mensagemBanco(e));
      setEnviando(false);
    }
  }

  return (
    <div className="cp-saida">
      <button className="cp-saida-abrir" disabled={ocupado || enviando}
        onClick={() => { setErro(""); janela.current.showModal(); }}>{titulo}</button>
      <dialog ref={janela} className="convites-modal" aria-labelledby="cp-saida-titulo"
        onCancel={e => { if (enviando) e.preventDefault(); }}>
        <h2 id="cp-saida-titulo">{titulo}?</h2>
        {mestre ? <>
          <p>Você vai excluir <strong>{sala.nome}</strong> para todos, incluindo o histórico, as rolagens salvas do mestre e os convites pendentes.</p>
          <p>As fichas e os NPCs continuarão nas bibliotecas dos donos. A exclusão é permanente.</p>
        </> : <>
          <p>Suas fichas deixarão de aparecer em <strong>{sala.nome}</strong> e continuarão na sua biblioteca.</p>
          <p>Para voltar, use o código da campanha ou peça outro convite ao mestre.</p>
        </>}
        {erro && <p role="alert">{erro}</p>}
        <div className="convites-acoes">
          <button disabled={enviando} onClick={() => janela.current.close()}>Cancelar</button>
          <button className="cp-saida-confirmar" disabled={enviando} onClick={confirmar}>
            {enviando ? "Aguarde…" : mestre ? "Excluir" : "Sair"}
          </button>
        </div>
      </dialog>
    </div>
  );
}

export default function Salas({ sala, usuarioId, voltar }) {
  const mestre = Boolean(sala.convite);
  const { iniciarEdicao, resetarFicha } = useContext(FichaContext);
  const [editando, setEditando] = useState(false);
  const [mesa, setMesa] = useState(null);
  const [erroMesa, setErroMesa] = useState("");
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const sequencia = useRef(0);

  const atualizar = useCallback(async () => {
    const atual = ++sequencia.current;
    try {
      const dados = await resultado(obterCliente().rpc("fichas_da_sala", { sala: sala.id }));
      if (atual === sequencia.current) {
        setErroMesa("");
        setMesa(dados);
      }
    } catch (e) {
      if (atual === sequencia.current) setErroMesa(mensagemBanco(e));
    }
  }, [sala.id]);

  useEffect(() => {
    const banco = obterCliente();
    const canal = banco.channel("mesa-" + sala.id)
      .on("postgres_changes", {
        event: "*", schema: "public", table: "eventos_sala", filter: "sala_id=eq." + sala.id,
      }, atualizar)
      .subscribe(estado => { if (estado === "SUBSCRIBED") atualizar(); });
    const inicio = setTimeout(atualizar, 0);
    const intervalo = setInterval(atualizar, 30000);
    return () => {
      clearTimeout(inicio);
      clearInterval(intervalo);
      banco.removeChannel(canal);
    };
  }, [sala.id, atualizar]);

  async function executar(acao) {
    if (ocupado) return;
    setOcupado(true);
    setErro("");
    try {
      await acao(obterCliente());
    } catch (e) {
      setErro(e.code === "PGRST116" ? "A ficha mudou em outra janela. Confira os valores atualizados." : mensagemBanco(e));
    } finally {
      await atualizar();
      setOcupado(false);
    }
  }

  function editar(ficha) {
    executar(async () => {
      const [personagemImg, inventario] = await Promise.all([
        carregarFoto(ficha.foto), carregarInventario(ficha.dados.inventario),
      ]);
      iniciarEdicao({ ...ficha.dados, id: ficha.id, caminhoFoto: ficha.foto, personagemImg, inventario });
      setEditando(true);
    });
  }

  function ajustar(ficha, campo, diferenca) {
    executar(async banco => {
      const { versao, favoritar, arquivar, ...dados } = ficha.dados;
      const valor = Math.max(0, Math.min(Number(dados.status[campo + "MAX"]), Number(dados.status[campo]) + diferenca));
      const status = { ...dados.status, [campo]: valor };
      await resultado(banco.from("fichas").update({
        dados: { ...dados, status }, versao: crypto.randomUUID(), atualizada_em: Date.now(),
        favorita: favoritar, arquivada: arquivar,
      }).eq("id", ficha.id).eq("dono", usuarioId).eq("versao", versao).select("id").single());
    });
  }

  if (editando) return <FichaCriacao modoEdicao setFichaShow={() => {
    resetarFicha();
    setEditando(false);
    atualizar();
  }} />;

  const proprias = mesa?.filter(f => f.minha) ?? [];
  const demais = mesa?.filter(f => !f.minha) ?? [];
  const jogadores = mestre ? demais : proprias;
  const npcs = proprias.filter(f => (f.dados.personagemInfos.nome || "").toLowerCase().includes(busca.trim().toLowerCase()));
  const acoes = { editar, ajustar, ocupado };

  return (
    <main className="cp">
      <div className="cp-topo">
        <div>
          <button className="cp-link" onClick={voltar}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 5l-7 7 7 7M3 12h18" />
            </svg>Minhas campanhas</button>
          <h1>{sala.nome}</h1>
        </div>
        {mestre && <Convite sala={sala} />}
      </div>
      <div className="cp-mesa">
        {erro && <p className="cp-painel" role="alert">{erro}</p>}
        {erroMesa && <p className="cp-painel" role="alert">{erroMesa}</p>}
        {!mesa && !erroMesa && <Carregamento icone="mesa" mensagem="Buscando as fichas da mesa…" />}
        {mesa && (
          <>
            <section className="cp-coluna">
              <h2 className="cp-divisor">{mestre ? "Jogadores" : "Minhas fichas"} <span>{jogadores.length}</span></h2>
              {!mestre && <Vinculos {...{ mestre, vinculadas: proprias, executar, ocupado, sala, usuarioId }} />}
              {!jogadores.length && <p className="cp-painel">{mestre ? "Compartilhe o convite para reunir os jogadores." : "Escolha uma ficha para jogar nesta campanha."}</p>}
              {jogadores.map(f => <FichaMesa key={f.id} sala={sala.id} ficha={f} expansivel={mestre} {...acoes} />)}
            </section>
            <aside className="cp-coluna">
              {mestre && (
                <>
                  <Dados sala={sala.id} />
                  <Historico sala={sala.id} />
                </>
              )}
              <h2 className="cp-divisor">{mestre ? "NPCs e monstros" : "Aliados"} <span>{mestre ? proprias.length : demais.length}</span></h2>
              {mestre ? (
                <>
                  <Vinculos {...{ mestre, vinculadas: proprias, executar, ocupado, sala, usuarioId }} />
                  {proprias.length > 0 && <input type="search" aria-label="Buscar NPC ou monstro" placeholder="Buscar por nome" value={busca} onChange={e => setBusca(e.target.value)} />}
                  {!npcs.length && <p className="cp-painel">{proprias.length ? "Nenhum resultado." : "Adicione fichas da sua biblioteca. Só você poderá vê-las."}</p>}
                  {npcs.map(f => <FichaMesa key={f.id} ficha={f} expansivel npc {...acoes} />)}
                </>
              ) : (
                <>
                  {!demais.length && <p className="cp-painel">As fichas dos aliados aparecerão aqui.</p>}
                  {demais.map(f => <FichaMesa key={f.id} ficha={f} aliado />)}
                </>
              )}
              <SaidaCampanha {...{ sala, mestre, usuarioId, voltar, ocupado }} />
            </aside>
          </>
        )}
      </div>
    </main>
  );
}
