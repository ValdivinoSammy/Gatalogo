import AcoesMesa from "./AcoesMesa.jsx";
import { instanciarModelo } from "../../services/modelos.js";
import { abrirPeloBotao } from "../movimento.js";
import Combate from "./Combate.jsx";
import Segurar from "../Segurar.jsx";
import Busca from "../Busca.jsx";
import EditorCopia from "../Ficha/EditorCopia.jsx";
import { abrirPersonagem, instanciaDaMesa, salvarPersonagem } from "../../services/personagens.js";
import { modeloDaSala } from "../../services/modelosBanco.js";
import EditorModelo from "../Sistema/EditorModelo.jsx";
import ModeloSala from "./ModeloSala.jsx";
import Icone from "../Icone.jsx";
import PerfisMesa from "./PerfisMesa.jsx";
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
    const usuario = evento.currentTarget.elements.usuario.value.trim().toLowerCase();
    setEnviando(true);
    setErro("");
    try {
      await resultado(obterCliente().rpc("convidar_amigo", { sala: sala.id, usuario_destino: usuario }));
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
      <button data-tom="info" onClick={e => {
        setErro("");
        setEnviado(false);
        abrirPeloBotao(janela.current, e.currentTarget);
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
          <label htmlFor="convite-usuario">Usuário do Gatálogo</label>
          <input id="convite-usuario" type="text" name="usuario" maxLength={25} required
            autoComplete="off" autoCapitalize="none" spellCheck={false} pattern="@?[A-Za-z0-9_]{3,24}"
            title="Use o @ do jogador com 3 a 24 letras, números ou _." placeholder="@jogador" disabled={enviando} />
          <p>Informe o @ do perfil. O convite chega pelo sino do Gatálogo.</p>
          {erro && <p role="alert">{erro}</p>}
          <button data-tom="sucesso" disabled={enviando}>{enviando ? "Enviando…" : "Enviar convite"}</button>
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
        {aberto ? "Concluir seleção" : mestre ? <><Icone nome="mais" /> Gerenciar NPCs e monstros</> : "Escolher minhas fichas"}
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
        onClick={e => { setErro(""); abrirPeloBotao(janela.current, e.currentTarget); }}>{titulo}</button>
      <dialog ref={janela} className="convites-modal" aria-labelledby="cp-saida-titulo"
        onCancel={e => { if (enviando) e.preventDefault(); }}>
        <h2 id="cp-saida-titulo">{titulo}?</h2>
        {mestre ? <>
          <p>Você vai excluir <strong>{sala.nome}</strong> para todos, incluindo o histórico, as rolagens salvas do mestre e os convites pendentes.</p>
          <p>Fichas criadas nesta campanha serão <strong>excluídas permanentemente</strong>. Fichas e NPCs da biblioteca serão preservados.</p>
        </> : <>
          <p>Suas fichas deixarão de aparecer em <strong>{sala.nome}</strong> até você voltar. As fichas da biblioteca serão preservadas.</p>
          <p>Para voltar, use o código da campanha ou peça outro convite ao mestre.</p>
        </>}
        {erro && <p role="alert">{erro}</p>}
        <div className="convites-acoes">
          <button disabled={enviando} onClick={() => janela.current.close()}>Cancelar</button>
          {mestre ? <Segurar className="cp-saida-confirmar" disabled={enviando} confirmar={confirmar} /> :
            <button className="cp-saida-confirmar" disabled={enviando} onClick={confirmar}>{enviando ? "Aguarde…" : "Sair"}</button>}
        </div>
      </dialog>
    </div>
  );
}

export default function Salas({ sala, usuarioId, voltar }) {
  const mestre = Boolean(sala.convite);
  const { iniciarEdicao, resetarFicha } = useContext(FichaContext);
  const [editando, setEditando] = useState(false);
  const [config, setConfig] = useState(null);
  const [personagem, abrirPersonagemMesa] = useState(null);
  const [mesa, setMesa] = useState(null);
  const [erroMesa, setErroMesa] = useState("");
  const [busca, setBusca] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const sequencia = useRef(0);

  const atualizar = useCallback(async () => {
    const atual = ++sequencia.current;
    try {
      const [dados, modelo] = await Promise.all([
        resultado(obterCliente().rpc("fichas_da_sala", { sala: sala.id })),
        modeloDaSala(sala.id),
      ]);
      if (atual === sequencia.current) {
        setErroMesa("");
        setConfig(modelo);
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
      if (ficha.dados.grupos) {
        abrirPersonagemMesa({ ficha, rascunho: await abrirPersonagem(ficha) });
        return;
      }
      const [personagemImg, inventario] = await Promise.all([
        carregarFoto(ficha.foto), carregarInventario(ficha.dados.inventario),
      ]);
      if (ficha.dados.modeloFicha) {
        setEditando({ ...ficha.dados, id: ficha.id, caminhoFoto: ficha.foto, personagemImg, inventario });
        return;
      }
      iniciarEdicao({ ...ficha.dados, id: ficha.id, caminhoFoto: ficha.foto, personagemImg, inventario });
      setEditando(true);
    });
  }

  function ajustar(ficha, campo, diferenca, tabelaId) {
    executar(async banco => {
      if (ficha.dados.grupos) {
        const instancia = structuredClone(instanciaDaMesa(ficha.dados));
        const valores = instancia.grupos.status.find(t => t.id === tabelaId).valores;
        valores[campo] = Math.max(0, Math.min(Number(valores[campo + "MAX"]), Number(valores[campo]) + diferenca));
        await salvarPersonagem(sala.id, usuarioId, ficha, instancia);
        return;
      }
      const { versao, favoritar, arquivar, ...dados } = ficha.dados;
      const tabelas = dados.tabelas?.status;
      const indice = tabelas?.findIndex(t => t.id === tabelaId) ?? 0;
      if (indice < 0) return;
      const anterior = indice === 0 ? dados.status : tabelas[indice].valores;
      const valor = Math.max(0, Math.min(Number(anterior[campo + "MAX"]), Number(anterior[campo]) + diferenca));
      const status = { ...anterior, [campo]: valor };
      if (indice === 0) dados.status = status;
      else dados.tabelas = { ...dados.tabelas, status: tabelas.map((t, i) =>
        i === indice ? { ...t, valores: status } : t) };
      await resultado(banco.from("fichas").update({
        dados, versao: crypto.randomUUID(), atualizada_em: Date.now(),
        favorita: favoritar, arquivada: arquivar,
      }).eq("id", ficha.id).eq("dono", usuarioId).eq("versao", versao).select("id").single());
    });
  }

  if (personagem && config) {
    const atual = mesa.find(f => f.id === personagem.ficha?.id);
    const modelo = mestre ? { ...config.modelo, grupos:Object.fromEntries(Object.entries(config.modelo.grupos).map(([k,lista])=>[k,lista.map(t=>({...t,oculta:false}))])) } : config.modelo;
    const rascunho = mestre && !personagem.rascunho ? instanciarModelo(modelo) : personagem.rascunho;
    return <EditorModelo jogador sistemaTeste={config.parametros} inicial={modelo} rascunho={rascunho}
      salvo={atual?.dados} voltar={() => abrirPersonagemMesa(null)}
      gravarFicha={async instancia => {
        await salvarPersonagem(sala.id, usuarioId, personagem.ficha, instancia);
        await atualizar();
        abrirPersonagemMesa(null);
      }} />;
  }

  if (editando?.modeloFicha) return <EditorCopia ficha={editando} naMesa voltar={() => {
    setEditando(false);
    atualizar();
  }} />;

  if (editando) return <FichaCriacao modoEdicao setFichaShow={() => {
    resetarFicha();
    setEditando(false);
    atualizar();
  }} />;

  const proprias = mesa?.filter(f => f.minha) ?? [];
  const demais = mesa?.filter(f => !f.minha) ?? [];
  const jogadores = mestre ? demais : proprias;
  const npcs = proprias.filter(f => (f.dados.personagemInfos.nome || "").toLowerCase().includes(busca.trim().toLowerCase()));
  function vincular(ficha, vinculos) {
    executar(() => salvarPersonagem(sala.id, usuarioId, ficha, { ...instanciaDaMesa(ficha.dados), vinculos }));
  }

  const acoes = { atualizar, editar, ajustar, vincular, ocupado, modelo: config?.modelo, sistema:config?.parametros };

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
        {config && <details className="cp-painel cp-apresentacao" open={!!config.introducao && !jogadores.length}>
          <summary>Sistema {config.sistema} · {config.modelo.nome}</summary>
          {config.introducao && <p>{config.introducao}</p>}
          {config.regras && <><h3>Regras da mesa</h3><p>{config.regras}</p></>}
          {!config.regras && !config.introducao && <p>As fichas desta campanha seguem o modelo definido pelo mestre.</p>}
        </details>}
        {erro && <p className="cp-painel" role="alert">{erro}</p>}
        {config?.parametros && mesa && <AcoesMesa sala={sala.id} {...{config,mesa,mestre,atualizar}}/>}
        {config?.parametros && mesa && <Combate sala={sala.id} config={config} mesa={mesa} mestre={mestre} atualizar={atualizar}/>}
        {erroMesa && <p className="cp-painel" role="alert">{erroMesa}</p>}
        {!mesa && !erroMesa && <Carregamento icone="mesa" mensagem="Buscando as fichas da mesa…" />}
        {mesa && (
          <>
            <section className="cp-coluna">
              <h2 className="cp-divisor">{mestre ? "Jogadores" : "Minhas fichas"} <span>{jogadores.length}</span></h2>
              {!mestre && config && <button disabled={ocupado} onClick={() => abrirPersonagemMesa({})}>
                <Icone nome="mais" /> Criar ficha na campanha
              </button>}
              {!mestre && !config && <Vinculos {...{ mestre, vinculadas: proprias, executar, ocupado, sala, usuarioId }} />}
              {!jogadores.length && <p className="cp-painel">{mestre ? "Compartilhe o convite para reunir os jogadores." : config ? "Crie seu personagem usando o modelo da campanha." : "Escolha uma ficha para jogar nesta campanha."}</p>}
              {jogadores.map(f => <FichaMesa key={f.id} sala={sala.id} ficha={f} expansivel={mestre} {...acoes} />)}
            </section>
            <aside className="cp-coluna">
              <PerfisMesa sala={sala.id} />
              <ModeloSala key={sala.id} sala={sala.id} mestre={mestre} dados={config} atualizar={atualizar} />
              {mestre && (
                <>
                  <Dados sala={sala.id} />
                  <Historico sala={sala.id} />
                </>
              )}
              <h2 className="cp-divisor">{mestre ? "NPCs e monstros" : "Aliados"} <span>{mestre ? proprias.length : demais.length}</span></h2>
              {mestre ? (
                <>
                  {config && <button disabled={ocupado} onClick={()=>abrirPersonagemMesa({})}>Criar NPC da campanha</button>}
                  <Vinculos {...{ mestre, vinculadas: proprias, executar, ocupado, sala, usuarioId }} />
                  {proprias.length > 0 && <Busca titulo="Buscar NPC ou monstro" valor={busca} alterar={setBusca} />}
                  {!npcs.length && <p className="cp-painel">{proprias.length ? "Nenhum resultado." : "Adicione fichas da sua biblioteca. Só você poderá vê-las."}</p>}
                  {npcs.map(f => <FichaMesa key={f.id} sala={f.dados.grupos?sala.id:null} ficha={f} expansivel npc {...acoes}
                    duplicar={()=>executar(async()=>{
                      const copia=await abrirPersonagem(f);
                      copia.personagem.nome=((copia.personagem.nome||"NPC").slice(0,21)+" (cópia)");
                      delete copia.personagem.foto;
                      await salvarPersonagem(sala.id,usuarioId,{foto:f.foto},copia);
                    })} />)}
                </>
              ) : (
                <>
                  {!demais.length && <p className="cp-painel">As fichas dos aliados aparecerão aqui.</p>}
                  {demais.map(f => <FichaMesa key={f.id} ficha={f} modelo={config?.modelo} aliado />)}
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
