import Carregamento from "../Carregamento.jsx";
import { lazy, Suspense, useEffect, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { mensagemBanco, resultado } from "../../services/banco.js";
import { FichaProvider } from "../../contexts/FichaProvider.jsx";
import "./campanha.css";

const Salas = lazy(() => import("./Salas.jsx"));

function Gerenciamento({ abrir, usuarioId }) {
  const [salas, setSalas] = useState(null);
  const [modo, setModo] = useState("lista");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const criando = modo === "criar";

  useEffect(() => {
    if (!usuarioId) return;
    let consulta = 0;
    function atualizar() {
      const numero = ++consulta;
      resultado(obterCliente().rpc("minhas_salas"))
        .then(lista => { if (numero === consulta) setSalas(lista); })
        .catch(e => { if (numero === consulta) setErro(mensagemBanco(e)); });
    }
    atualizar();
    window.addEventListener("gatalogo:campanhas", atualizar);
    return () => {
      consulta++;
      window.removeEventListener("gatalogo:campanhas", atualizar);
    };
  }, [usuarioId]);

  function mudar(tela) {
    setErro("");
    setModo(tela);
  }

  async function acessar(evento) {
    evento.preventDefault();
    if (ocupado) return;
    const valor = new FormData(evento.currentTarget).get("valor").trim();
    if (!valor) return setErro(criando ? "Informe um nome." : "Informe o código de convite.");
    setOcupado(true);
    setErro("");
    const banco = obterCliente();
    try {
      if (criando) {
        abrir(await resultado(banco.from("salas").insert({ nome: valor }).select("id,nome,convite").single()));
      } else {
        const id = await resultado(banco.rpc("entrar_sala", { codigo: valor }));
        window.dispatchEvent(new Event("gatalogo:convites"));
        const lista = await resultado(banco.rpc("minhas_salas"));
        const sala = lista.find(item => item.id === id);
        if (!sala) throw new Error("Campanha indisponível. Reabra a lista.");
        abrir(sala);
      }
    } catch (e) {
      setErro(e.code === "22P02" ? "Confira o código de convite." : mensagemBanco(e));
      setOcupado(false);
    }
  }

  const formulario = (
    <form key={modo} onSubmit={acessar} className="cp-form">
      <label htmlFor="cp-valor">{criando ? "Nome da campanha" : "Código de convite"}</label>
      <input id="cp-valor" name="valor" required autoFocus maxLength={criando ? 80 : 64}
        placeholder={criando ? "Ex. As ruínas de Eldora" : "Cole o código do mestre"} />
      <button disabled={ocupado}>{ocupado ? "Aguarde…" : criando ? "Criar campanha" : "Entrar"}</button>
    </form>
  );

  return (
    <main className="cp">
      <div className="cp-banner">
        <div>
          <h1>{criando ? "Nova campanha" : "Minhas campanhas"}</h1>
          <p>{criando ? "Crie sua mesa e convide os jogadores." : "Continue sua aventura ou reúna um novo grupo."}</p>
        </div>
      </div>
      <div className="cp-centro">
        {!usuarioId ? <p>Entre na sua conta para acessar as campanhas.</p> : criando ? (
          <section className="cp-painel cp-criar">
            <button className="cp-link" disabled={ocupado} onClick={() => mudar("lista")}><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10 5l-7 7 7 7M3 12h18" />
            </svg>Minhas campanhas</button>
            <h2>Crie sua própria campanha</h2>
            <p>Você será o mestre. O código de convite ficará disponível na mesa.</p>
            {formulario}
          </section>
        ) : (
          <>
            <div className="cp-acoes">
              <button className="cp-claro" aria-expanded={modo === "entrar"} disabled={ocupado}
                onClick={() => mudar(modo === "entrar" ? "lista" : "entrar")}>
                Entrar em uma campanha
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <button disabled={ocupado} onClick={() => mudar("criar")}>＋ Crie sua própria campanha</button>
            </div>
            {modo === "entrar" && <div className="cp-painel">{formulario}</div>}
            <h2 className="cp-divisor">Campanhas atuais {salas && <span>{salas.length}</span>}</h2>
            {!salas && !erro && <Carregamento icone="campanhas" mensagem="Buscando suas campanhas…" />}
            {salas?.length === 0 && <p className="cp-painel">Você ainda não participa de nenhuma campanha.</p>}
            {salas?.map(sala => (
              <button className="cp-cartao" key={sala.id} onClick={() => abrir(sala)} disabled={ocupado}>
                <span className="cp-selo" aria-hidden="true">{sala.convite ? "♛" : "♞"}</span>
                <span><small>{sala.convite ? "Mestre" : "Jogador"}</small><strong>{sala.nome}</strong></span>
                <span aria-hidden="true">→</span>
              </button>
            ))}
          </>
        )}
        {erro && <p role="alert">{erro}</p>}
      </div>
    </main>
  );
}

export default function Campanha({ usuarioId }) {
  const [sala, setSala] = useState(null);
  return sala ? (
    <FichaProvider dono={usuarioId}>
      <Suspense fallback={<Carregamento icone="mesa" mensagem="Preparando a mesa…" />}>
        <Salas sala={sala} usuarioId={usuarioId} voltar={() => setSala(null)} />
      </Suspense>
    </FichaProvider>
  ) : <Gerenciamento abrir={setSala} usuarioId={usuarioId} />;
}
