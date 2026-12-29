import { useRef, useState } from "react";
import { mensagemBanco, salvarPerfil } from "../../services/banco.js";
import Foto from "../Foto.jsx";

function Tema() {
  const [escuro, setEscuro] = useState(document.documentElement.dataset.tema === "escuro");

  function alternar() {
    const tema = escuro ? "claro" : "escuro";
    document.documentElement.dataset.tema = tema;
    setEscuro(!escuro);
    try {
      localStorage.setItem("gatalogo:tema", tema);
    } catch {
      // A troca ainda funciona quando o navegador bloqueia o armazenamento.
    }
  }

  return (
    <button type="button" role="switch" aria-checked={escuro} className="perfil-tema" onClick={alternar}>
      <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M21 14a9.5 9.5 0 0 1-11-11A9.5 9.5 0 1 0 21 14Z" strokeLinejoin="round" />
        <path d="M17 2v8M13 6h8" strokeLinecap="round" />
      </svg>
      Tema escuro
      <span aria-hidden="true" />
    </button>
  );
}

export default function Perfil({ perfil, aoSalvar }) {
  const seletor = useRef(null);
  const [foto, setFoto] = useState(null);
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    const campos = new FormData(evento.currentTarget);
    setOcupado(true);
    setMensagem("");
    try {
      const atualizado = await salvarPerfil(perfil, campos.get("nome"), foto);
      aoSalvar(atualizado);
      setFoto(null);
      setMensagem("Perfil salvo.");
    } catch (erro) {
      setMensagem(mensagemBanco(erro));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <>
      <form onSubmit={enviar} className="conta-form">
        <div className="perfil-imagem">
          <button type="button" className="perfil-trocar" disabled={ocupado}
            onClick={() => seletor.current.click()}>
            <span>
              <Foto className="foto-perfil" arquivo={foto || perfil.imagem} alt="" />
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M3 6h4l2-3h6l2 3h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z" />
                <circle cx="12" cy="13" r="4" />
              </svg>
            </span>
            Alterar foto de perfil
          </button>
          <input ref={seletor} type="file" hidden id="foto-perfil"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp"
            onChange={evento => {
              const arquivo = evento.target.files[0];
              if (!arquivo) return;
              evento.target.value = "";
              setFoto(arquivo);
              setMensagem("");
            }} />
          {foto && <button type="button" className="conta-alternar" disabled={ocupado}
            onClick={() => { setFoto(null); setMensagem(""); }}>Desfazer troca</button>}
        </div>
        <label htmlFor="nome-perfil">Nome de exibição</label>
        <input id="nome-perfil" name="nome" maxLength={80} defaultValue={perfil.nome} disabled={ocupado} />
        <button className="conta-enviar" disabled={ocupado}>Salvar perfil</button>
      </form>
      <Tema />
      {ocupado && <p role="status">Salvando…</p>}
      {mensagem && <p className="conta-status no-m" role="status">{mensagem}</p>}
    </>
  );
}
