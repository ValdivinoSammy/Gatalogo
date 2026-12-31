import Icone from "../Icone.jsx";
import DiscordPerfil from "./DiscordPerfil.jsx";
import { discordAtivo } from "../../services/discord.js";
import CartaoPerfil from "./CartaoPerfil.jsx";
import { useRef, useState } from "react";
import { mensagemBanco, salvarPerfil } from "../../services/banco.js";
import Foto from "../Foto.jsx";

export default function Perfil({ perfil, aoSalvar, sair, saindo }) {
  const [editando, setEditando] = useState(false);
  const [links, setLinks] = useState([]);
  const [conectando, setConectando] = useState(false);
  const redes = perfil.redes ?? [];
  const discord = discordAtivo && redes.find(link => /^https:\/\/discord\.com\/users\/\d+\/?$/.test(link));
  const limite = discord ? 3 : 4;
  const seletor = useRef(null);
  const [foto, setFoto] = useState(null);
  const [mensagem, setMensagem] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(evento) {
    evento.preventDefault();
    if (conectando || ocupado) return;
    const campos = new FormData(evento.currentTarget);
    if (discord) campos.append("rede", discord);
    setOcupado(true);
    setMensagem("");
    try {
      const atualizado = await salvarPerfil(perfil, campos, foto);
      aoSalvar(atualizado);
      setEditando(false);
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
      {!editando ? <CartaoPerfil perfil={perfil} proprio>
        <div className="perfil-acoes">
          <button type="button" aria-label="Editar perfil" title="Editar perfil" disabled={saindo}
            onClick={() => {
              setLinks(redes.filter(link => link !== discord));
              setMensagem("");
              setEditando(true);
            }}>
            <Icone nome="editar" />
          </button>
          <button type="button" className="perfil-sair" aria-label="Sair da conta" title="Sair da conta"
            disabled={saindo} onClick={sair}>
            <Icone nome="sair" />
          </button>
        </div>
      </CartaoPerfil> : <form onSubmit={enviar} className="conta-form perfil-edicao">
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
        <label htmlFor="usuario-perfil">Nome de usuário (@)</label>
        <input id="usuario-perfil" name="usuario" defaultValue={perfil.usuario} required
          pattern="@?[A-Za-z0-9_]{3,24}" title="Use de 3 a 24 letras sem acento, números ou _"
          autoCapitalize="none" spellCheck={false} disabled={ocupado} />
        <small>Use de 3 a 24 letras sem acento, números ou _.</small>
        <label htmlFor="sobre-perfil">Sobre mim</label>
        <textarea id="sobre-perfil" name="sobre" rows={3} maxLength={240} disabled={ocupado}
          defaultValue={perfil.sobre} placeholder="Que tipo de aventura você gosta de jogar?" />
        <fieldset className="perfil-sociais" disabled={ocupado || conectando}>
          <legend>Redes sociais</legend>
          {discordAtivo && <DiscordPerfil perfil={perfil} aoSalvar={aoSalvar} vinculo={discord}
            bloquear={setConectando} ocupado={conectando} semEspaco={links.filter(link => link.trim()).length >= 4} />}
          {links.map((link, i) => (
            <div className="perfil-link" key={i}>
              <input type="url" name="rede" maxLength={512} aria-label={"Link " + (i + 1)}
                value={link} placeholder="https://…" onChange={e => setLinks(links.map((atual, j) => i === j ? e.target.value : atual))} />
              <button type="button" className="conta-alternar" aria-label={"Remover link " + (i + 1)}
                onClick={() => setLinks(links.filter((_, j) => j !== i))}>×</button>
            </div>
          ))}
          {links.length < limite && <button type="button" className="conta-alternar perfil-adicionar"
            onClick={() => setLinks([...links, ""])}>+ Adicionar link</button>}
          <small>Até 4 redes no perfil. Use links HTTPS.</small>
        </fieldset>
        <label className="perfil-compartilhar">
          <input type="checkbox" name="mostrar" defaultChecked={perfil.mostrar_campanhas} disabled={ocupado} />
          Mostrar todas as minhas campanhas aos colegas de mesa
        </label>
        <small>Quem joga com você verá seu perfil e suas redes. Por padrão, só aparecem as <strong>campanhas em comum</strong>.</small>
        <div className="perfil-botoes">
          <button type="button" disabled={ocupado || conectando} className="conta-alternar"
            onClick={() => { setEditando(false); setFoto(null); setMensagem(""); }}>Cancelar</button>
          <button className="conta-enviar" disabled={ocupado || conectando}>Salvar perfil</button>
        </div>
      </form>}
      {ocupado && <p role="status">Salvando…</p>}
      {mensagem && <p className="conta-status no-m" role="status">{mensagem}</p>}
    </>
  );
}
