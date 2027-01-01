import Termo from "../../Sistema/Termo.jsx";
import { MenuContext } from "../../../contexts/MenuContext";
import Carrossel from "./Carrossel.jsx";
import Segurar from "../../Segurar.jsx";
import Icone from "../../Icone.jsx";
import Carregamento from "../../Carregamento.jsx";
import { useContext, useEffect, useRef, useState } from "react";
import { carregarInventario, mensagemBanco } from "../../../services/banco.js";
import Foto from "../../Foto.jsx";
import { FichaContext } from "../../../contexts/FichaContext.jsx";
import "./FGerenciamento.css";

function FichasGerenciamento(props) {
  const { setConteudoAtual, setselectedAtual } = useContext(MenuContext);
  const { iniciarEdicao, resetarFicha, banco } = useContext(FichaContext);
  const { salvarFicha, excluirFicha, salvarColecao, excluirColecao } = banco;
  const [erroBanco, setErroBanco] = useState("");
  const [abrindo, abrir] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [opSelected, setopSelected] = useState("Todas");
  const [hiddenD, sethiddenD] = useState(true);
  const [fichas, setFichas] = useState([]);
  const [colecoes, setColecoes] = useState([]);
  const [colecaoSelecionadaId, setColecaoSelecionadaId] = useState(null);
  const [salvandoColecao, setSalvandoColecao] = useState(false);

  const dialogoRef = useRef(null);
  const [dialogo, setDialogo] = useState(null);
  const [nomeColecao, setNomeColecao] = useState("");
  const [erroDialogo, setErroDialogo] = useState("");
  const [processandoDialogo, setProcessandoDialogo] = useState(false);

  useEffect(() => {
    if (dialogo && !dialogoRef.current.open) {
      dialogoRef.current.showModal();
    }
  }, [dialogo]);

  function fecharDialogo() {
    setDialogo(null);
    setNomeColecao("");
    setErroDialogo("");
  }

  const colecaoSelecionada = colecoes.find(
    colecao => colecao.id === colecaoSelecionadaId
  );

  const totalDe = { todas: fichas.filter(ficha => !ficha.arquivar).length, favoritas: fichas.filter(ficha => ficha.favoritar && !ficha.arquivar).length, arquivadas: fichas.filter(ficha => ficha.arquivar).length, };


  useEffect(() => {
    let ativo = true;
    Promise.resolve().then(() => ativo ? Promise.all([banco.listarColecoes(), banco.listarFichas()]) : [[], []])
      .then(([listas, registros]) => {
        if (!ativo) return;
        setColecoes(listas);
        setFichas(registros);
      })
      .catch(erro => { if (ativo) setErroBanco(mensagemBanco(erro)); })
      .finally(() => { if (ativo) setCarregando(false); });
    return () => { ativo = false; };
  }, [banco]);

  const fichaDestaque = fichas.filter(ficha => !ficha.arquivar).reduce((maisRecente, ficha) => {
    if (!maisRecente || (ficha.atualizadaEm ?? 0) > (maisRecente.atualizadaEm ?? 0)) {
      return ficha;
    }

    return maisRecente;
  }, null);

  async function atualizarFicha(ficha, alteracoes) {
    const fichaAtualizada = {
      ...ficha,
      ...alteracoes,
      atualizadaEm: Date.now(),
    };

    try {
      const salva = await salvarFicha(fichaAtualizada, true);

      setFichas(anteriores =>
        anteriores.map(item =>
          item.id === ficha.id ? (salva ?? fichaAtualizada) : item
        )
      );
    } catch (erro) {
      setErroBanco(mensagemBanco(erro));
    }
  }

  async function confirmarExclusao() {
    await excluirFicha(dialogo.ficha.id);
    setFichas(anteriores => anteriores.filter(item => item.id !== dialogo.ficha.id));
  }

  async function editarFicha(ficha) {
    let completa = ficha;
    if (ficha.inventario?.some(item => item.caminhoImagem && !item.imagem)) {
      abrir(true);
      try {
        completa = { ...ficha, inventario: await carregarInventario(ficha.inventario) };
      } catch (erro) {
        setErroBanco(mensagemBanco(erro));
        abrir(false);
        return;
      }
    }
    if (completa.modeloFicha) return props.setFichaShow(completa);
    iniciarEdicao(completa);
    props.setFichaShow("FichaEdicao");
  }

  function acoesDaFicha(ficha) {
    return (
      <div className="ficha-edit">
        <button data-tom="info" onClick={() => editarFicha(ficha)}>
          Editar
        </button>

        <button data-tom="ouro" onClick={() =>
          atualizarFicha(ficha, { favoritar: !ficha.favoritar })
        }>
          {ficha.favoritar ? "Desfavoritar" : "Favoritar"}
        </button>

        <button data-tom="aviso" onClick={() =>
          atualizarFicha(ficha, { arquivar: !ficha.arquivar })
        }>
          {ficha.arquivar ? "Desarquivar" : "Arquivar"}
        </button>

        <button data-tom="perigo" type="button" onClick={() => setDialogo({ tipo: "exclusao", ficha })}>
          Excluir
        </button>
      </div>
    );
  }

  const fichasVisiveis = fichas.filter(ficha => {
    if (opSelected === "Arquivadas") return ficha.arquivar;
    if (opSelected === "Favoritas") return ficha.favoritar && !ficha.arquivar;
    return !ficha.arquivar;
  });

  const fichasDaGrade = colecaoSelecionada ? fichas.filter(ficha => colecaoSelecionada.fichaIds.includes(ficha.id)) : fichasVisiveis;

  async function criarColecao(nome) {
    const colecao = { id: crypto.randomUUID(), nome, fichaIds: [] };
    await salvarColecao(colecao);
    setColecoes(anteriores => [...anteriores, colecao]);
    setColecaoSelecionadaId(colecao.id);
  }

  const excluindoColecao = dialogo?.tipo === "exclusaoColecao";
  const rotuloExclusao = excluindoColecao ? "Excluir coleção" : "Excluir ficha";

  async function confirmarExclusaoColecao() {
    const { id } = dialogo.colecao;
    await excluirColecao(id);
    setColecoes(anteriores => anteriores.filter(colecao => colecao.id !== id));
    setColecaoSelecionadaId(null);
  }

  async function enviarDialogo(evento) {
    evento?.preventDefault();
    if (evento && dialogo.tipo !== "colecao") return;
    if (processandoDialogo) return;

    const criando = dialogo.tipo === "colecao";
    const nome = nomeColecao.trim();
    if (criando && !nome) {
      setErroDialogo("Digite um nome para a coleção.");
      return;
    }

    setProcessandoDialogo(true);
    setErroDialogo("");
    try {
      if (criando) await criarColecao(nome);
      else if (excluindoColecao) await confirmarExclusaoColecao();
      else await confirmarExclusao();

      dialogoRef.current.close();
    } catch (erro) {
      console.error("Erro ao concluir ação:", erro);
      setErroDialogo(criando
        ? "Não foi possível criar a coleção. Tente novamente."
        : excluindoColecao ? "Não foi possível excluir a coleção. Tente novamente." : "Não foi possível excluir a ficha. Tente novamente.");
    } finally {
      setProcessandoDialogo(false);
    }
  }

  async function alterarFichaNaColecao(fichaId, marcado) {
    if (!colecaoSelecionada || salvandoColecao) return;

    const ids = colecaoSelecionada.fichaIds;
    const atualizada = {
      ...colecaoSelecionada,
      fichaIds: marcado
        ? [...ids, fichaId]
        : ids.filter(id => id !== fichaId),
    };

    setSalvandoColecao(true);

    try {
      if (banco.alterarVinculo) await banco.alterarVinculo(atualizada.id, fichaId, marcado);
      else await salvarColecao(atualizada);
      setColecoes(anteriores =>
        anteriores.map(colecao =>
          colecao.id === atualizada.id ? atualizada : colecao
        )
      );
    } catch (erro) {
      setErroBanco(mensagemBanco(erro));
    } finally {
      setSalvandoColecao(false);
    }
  }


  if (abrindo) return <Carregamento mensagem="Abrindo a ficha e o inventário…"/>;
  return (
    <div className='box'>
      <div className="fichas-banner">
        <div className="fichas-message">
          <div className="p-lr ">

            <h1 className="no-m h1-fichas">Fichas</h1>
          </div>
          <div className="">
            <p className="no-m p-lr fw ">Gerencie, visualize e crie as fichas dos seus personagens em um só lugar.</p>
          </div>
        </div>
      </div>

      {erroBanco && <p className="m-limite" role="alert">{erroBanco}</p>}
      {carregando ? <Carregamento parcial icone="fichas" mensagem="Buscando suas fichas…" /> : (
      <div className="m-limite d-f gap-20">
        <div className="mb">
          <div className="ficha-card-lateral fs-0">
            <div className="fs-0 title-MF"><h3 className="no-m">Minhas Fichas</h3></div>
            <div className="btn-new-ficha">
              <button onClick={() => { resetarFicha(); props.setFichaShow("FichaCriação"); }}>
                <Icone nome="ficha" tamanho={19} /> Criar nova ficha
              </button>
              <button data-tom="info" onClick={()=>{setConteudoAtual("Modelos");setselectedAtual("Sistema")}}>Modelos de fichas</button>
            </div>
            <ul className="ul-card-lateral">
              <div onClick={() => { setopSelected("Todas"); setColecaoSelecionadaId(null) }} className={!colecaoSelecionada && opSelected === "Todas" ? "list-ficha-card-lateral opselected" : "list-ficha-card-lateral"}><li>Todas</li> <p className="totalDe-fichas no-m" >{totalDe.todas}</p></div>
              <div onClick={() => { setopSelected("Favoritas"); setColecaoSelecionadaId(null) }} className={!colecaoSelecionada && opSelected === "Favoritas" ? "list-ficha-card-lateral opselected" : "list-ficha-card-lateral"}><li>Favoritas</li> <p className="totalDe-fichas no-m" >{totalDe.favoritas}</p></div>
              <div onClick={() => { setopSelected("Arquivadas"); setColecaoSelecionadaId(null) }} className={!colecaoSelecionada && opSelected === "Arquivadas" ? "list-ficha-card-lateral opselected" : "list-ficha-card-lateral"}><li>Arquivadas</li> <p className="totalDe-fichas no-m" >{totalDe.arquivadas}</p></div>
            </ul>
            <section className="fichas-colecoes" aria-labelledby="titulo-colecoes">
              <div className="fichas-coleções">
                <h3 id="titulo-colecoes" className="no-m"><Termo tema="colecoes" texto="Coleções"/></h3>
                <button type="button" aria-label="Criar coleção" onClick={() => setDialogo({ tipo: "colecao" })}><Icone nome="mais" /></button>
              </div>
              {colecoes.length > 0 ? (
                <ul className="rolagem ul-card-lateral lista-colecoes">
                  {colecoes.map(colecao => (
                    <li key={colecao.id}>
                      <button
                        type="button"
                        className={colecaoSelecionadaId === colecao.id ? "list-ficha-card-lateral opselected" : "list-ficha-card-lateral"}
                        aria-pressed={colecaoSelecionadaId === colecao.id}
                        onClick={() => setColecaoSelecionadaId(colecao.id)}
                      >
                        <span>{colecao.nome}</span>
                        <p className="totalDe-fichas no-m">
                          {fichas.filter(ficha => colecao.fichaIds.includes(ficha.id)).length}
                        </p>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="colecoes-vazias no-m">Nenhuma coleção criada.</p>
              )}
            </section>
          </div>

        </div>

        <div className="ficha-conteudos f1">
          <div className="d-f gap-20 title-destaque"><h3 className="bl no-m">Ficha em Destaque</h3> <button onClick={() => sethiddenD(!hiddenD)} className="hidden-destaque" aria-expanded={hiddenD} aria-label={hiddenD ? "Recolher destaque" : "Mostrar destaque"}><Icone nome={hiddenD ? "menos" : "mais"} /></button></div>
          {hiddenD && fichaDestaque && <div className="card-ficha">
            <div className="picture-card-ficha"><img className="img-back" src={import.meta.env.BASE_URL + "fundos/moldura-card-ficha.png"} alt="moldura" /><Foto className="picture-in-card" arquivo={fichaDestaque.personagemImg} alt="Personagem" /></div>
            <div className="resumo-info">
              <h2 className="no-m">{fichaDestaque.personagemInfos.nome}</h2>
              <div className="d-f gap-20"><p className="no-m">{fichaDestaque.personagemInfos.idade} Anos</p>{fichaDestaque.personagemInfos.cr && <>|<p className="no-m">{fichaDestaque.personagemInfos.cr}</p></>}|<p className="no-m">{fichaDestaque.numberDeMaster} Maestrias</p></div>
              <p className="sobre-p rolagem no-m">{fichaDestaque.personagemInfos.descri}</p>
            </div>
            {acoesDaFicha(fichaDestaque)}
          </div>}

          <div className="todas-fichas">
            <h3 className="bl no-m"> Fichas: {colecaoSelecionada?.nome ?? opSelected}</h3>
            {colecaoSelecionada && (
              <div>
                <button
                  type="button"
                  onClick={() => setDialogo({ tipo: "exclusaoColecao", colecao: colecaoSelecionada })}
                >
                  Excluir coleção
                </button>
              </div>
            )}
            {colecaoSelecionada && (
              <fieldset disabled={salvandoColecao}>
                <legend>Fichas de {colecaoSelecionada.nome}</legend>

                {fichas.map(ficha => (
                  <div key={ficha.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={colecaoSelecionada.fichaIds.includes(ficha.id)}
                        onChange={e => alterarFichaNaColecao(ficha.id, e.target.checked)}
                      />
                      {ficha.personagemInfos.nome}
                    </label>
                  </div>
                ))}
              </fieldset>
            )}
            <Carrossel key={colecaoSelecionadaId ?? opSelected} fichas={fichasDaGrade} acoes={acoesDaFicha} />

          </div>

        </div>

      </div>

      )}
      <dialog
        ref={dialogoRef}
        className="ficha-dialogo"
        aria-labelledby="ficha-dialogo-titulo"
        onClose={fecharDialogo}
        onCancel={evento => {
          if (processandoDialogo) evento.preventDefault();
        }}
      >
        {dialogo && (
          <form className="ficha-dialogo-form" onSubmit={enviarDialogo}>
            <h2 id="ficha-dialogo-titulo" className="no-m">
              {dialogo.tipo === "colecao" ? "Nova coleção" : rotuloExclusao}
            </h2>

            {dialogo.tipo === "colecao" ? (
              <label className="ficha-dialogo-campo">
                Nome da coleção
                <input
                  type="text"
                  autoFocus
                  required
                  disabled={processandoDialogo}
                  value={nomeColecao}
                  onChange={evento => {
                    setNomeColecao(evento.target.value);
                    setErroDialogo("");
                  }}
                />
              </label>
            ) : (
              <p className="no-m">
                Excluir <strong>{excluindoColecao ? dialogo.colecao.nome : dialogo.ficha.personagemInfos.nome}</strong> permanentemente?
                {excluindoColecao && " As fichas continuam salvas."}
              </p>
            )}

            {erroDialogo && <p className="ficha-dialogo-erro no-m" role="alert">{erroDialogo}</p>}

            <div className="ficha-dialogo-acoes">
              <button
                type="button"
                className="ficha-dialogo-cancelar"
                autoFocus={dialogo.tipo !== "colecao"}
                disabled={processandoDialogo}
                onClick={() => dialogoRef.current.close()}
              >
                Cancelar
              </button>
              {dialogo.tipo === "colecao" ?
                <button type="submit" disabled={processandoDialogo}>Criar coleção</button> :
                <Segurar className="ficha-dialogo-excluir" disabled={processandoDialogo} confirmar={enviarDialogo} />}
            </div>
          </form>
        )}
      </dialog>
    </div>
  )
}

export default FichasGerenciamento