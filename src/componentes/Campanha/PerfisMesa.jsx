import { abrirPeloBotao } from "../movimento.js";
import { useRef, useState } from "react";
import CartaoPerfil from "../Conta/CartaoPerfil.jsx";
import Foto from "../Foto.jsx";
import { obterCliente } from "../../services/auth.js";
import { carregarFoto, mensagemBanco, resultado } from "../../services/banco.js";

export default function PerfisMesa({ sala }) {
  const janela = useRef(null);
  const consulta = useRef(0);
  const [pessoas, setPessoas] = useState(null);
  const [perfil, setPerfil] = useState(null);
  const [erro, setErro] = useState("");

  async function abrir(e) {
    const atual = ++consulta.current;
    setErro("");
    setPerfil(null);
    setPessoas(null);
    abrirPeloBotao(janela.current, e.currentTarget);
    try {
      const lista = await resultado(obterCliente().rpc("perfis_da_mesa", { sala }));
      if (atual !== consulta.current) return;
      setPessoas(lista);
      for (const pessoa of lista) {
        if (!pessoa.foto) continue;
        const imagem = await carregarFoto(pessoa.foto);
        if (atual !== consulta.current) return;
        setPessoas(anteriores => anteriores.map(p => p === pessoa ? { ...pessoa, imagem } : p));
      }
    } catch (e) {
      if (atual === consulta.current) setErro(mensagemBanco(e));
    }
  }

  const atual = pessoas?.find(p => p.usuario === perfil);
  return (
    <>
      <button className="cp-claro perfis-abrir" onClick={abrir} aria-haspopup="dialog">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M16 4a4 4 0 0 1 0 8M17 14q5 1 5 7" />
        </svg>
        Perfis da mesa
      </button>
      <dialog className="convites-modal perfis-modal" ref={janela} aria-labelledby="perfis-titulo"
        onClose={() => { consulta.current++; setPessoas(null); }}>
        <div className="convites-topo">
          <h2 id="perfis-titulo">Perfis da mesa</h2>
          <button aria-label="Fechar perfis" onClick={() => janela.current.close()}>×</button>
        </div>
        {erro ? <p role="alert">{erro}</p> : !pessoas ? <p>Buscando perfis…</p> : atual ? <>
          <CartaoPerfil perfil={atual} />
          <button className="cp-claro" onClick={() => setPerfil(null)}>Voltar à lista</button>
        </> : pessoas.length ? pessoas.map(p => (
          <button key={p.usuario} className="cp-claro perfis-pessoa" onClick={() => setPerfil(p.usuario)}>
            <Foto arquivo={p.imagem} alt="" />
            <span>{p.nome || "Aventureiro"}{p.eu && " (você)"}<small>@{p.usuario}</small></span>
            <small>{p.mestre ? "Mestre" : "Jogador"}</small>
          </button>
        )) : <p>Esta mesa não está disponível.</p>}
      </dialog>
    </>
  );
}
