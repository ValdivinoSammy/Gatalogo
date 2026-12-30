import { Rede } from "./IconeRede.jsx";
import { useState } from "react";
import Foto from "../Foto.jsx";
import { obterCliente } from "../../services/auth.js";
import { mensagemBanco, resultado } from "../../services/banco.js";
import "./cartaoPerfil.css";


export default function CartaoPerfil({ perfil, proprio = false, children }) {
  const [campanhas, setCampanhas] = useState(perfil.campanhas);
  const [erro, setErro] = useState("");

  async function abrir(evento) {
    if (!proprio || !evento.currentTarget.open || campanhas) return;
    setErro("");
    try {
      const lista = await resultado(obterCliente().rpc("minhas_salas"));
      setCampanhas(lista.map(s => s.nome));
    } catch (e) {
      setErro(mensagemBanco(e));
    }
  }

  return (
    <article className={proprio ? "cartao-perfil perfil-proprio" : "cartao-perfil"}>
      <div className="perfil-capa" aria-hidden="true" />
      {children}
      <div className="perfil-retrato">
        <Foto arquivo={perfil.imagem} className="foto-perfil" alt="" />
      </div>
      <div className="perfil-bio">
        <h2>{perfil.nome || "Aventureiro"}</h2>
        <span>@{perfil.usuario}</span>
        {perfil.sobre && <p>{perfil.sobre}</p>}
        <details onToggle={abrir}>
          <summary>
            {proprio || perfil.mostrar_campanhas ? "Campanhas participadas" : "Campanhas em comum"}
          </summary>
          {erro ? <p role="alert">{erro}</p> : !campanhas ? <p>Buscando campanhas…</p> :
            campanhas.length ? <ul>{campanhas.map((nome, i) => <li key={i}>{nome}</li>)}</ul>
              : <p>Nenhuma campanha no momento.</p>}
        </details>
      </div>
      {!!perfil.redes?.length && <div className="perfil-redes">
        {perfil.redes.map((link, i) => <Rede key={i} valor={link} />)}
      </div>}
    </article>
  );
}
