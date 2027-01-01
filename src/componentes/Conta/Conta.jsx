import Carregamento from "../Carregamento.jsx";
import { lazy, Suspense, useLayoutEffect, useRef, useState } from "react";
import { authConfigurado, cadastrar, entrar, sair } from "../../services/auth.js";
import Importacao from "./Importacao.jsx";
import "./conta.css";

const Perfil = lazy(() => import("./Perfil.jsx"));

function mensagemDoErro(erro) {
  switch (erro.code) {
    case "email_not_confirmed":
      return "Confirme seu e-mail antes de entrar.";
    case "invalid_credentials":
      return "Confira o e-mail e a senha.";
    case "over_email_send_rate_limit":
      return "Limite de envio de e-mails atingido. Tente novamente mais tarde.";
    case "email_address_not_authorized":
      return "O Supabase ainda não pode enviar confirmação para esse endereço.";
    case "weak_password":
      return "Escolha uma senha mais forte.";
    default:
      return erro.message || "Não foi possível concluir a operação.";
  }
}

function JanelaPerfil({ voltar, children }) {
  const janela = useRef(null);

  useLayoutEffect(() => {
    const elemento = janela.current;
    elemento.showModal();
    return () => elemento.close();
  }, []);

  return (
    <dialog className="janela-perfil" ref={janela} aria-label="Perfil" onCancel={voltar}>
      {children}
    </dialog>
  );
}

export default function Conta({ voltar, sessao, carregando, aoEntrar, perfil, aoSalvar }) {
  const [criando, setCriando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");

  async function enviarFormulario(evento) {
    evento.preventDefault();
    const campos = new FormData(evento.currentTarget);
    const email = campos.get("email");
    const senha = campos.get("senha");

    setOcupado(true);
    setErro("");
    setMensagem("");
    try {
      if (criando) {
        const { session } = await cadastrar(email, senha);
        if (session) {
          aoEntrar(session);
        } else {
          setMensagem("Confira sua caixa de entrada e confirme o e-mail antes de entrar.");
        }
      } else {
        aoEntrar(await entrar(email, senha));
      }
    } catch (falha) {
      setErro(mensagemDoErro(falha));
    } finally {
      setOcupado(false);
    }
  }

  async function encerrarSessao() {
    setOcupado(true);
    setErro("");
    setMensagem("");
    try {
      await sair();
      setCriando(false);
    } catch (falha) {
      setErro(mensagemDoErro(falha));
    } finally {
      setOcupado(false);
    }
  }

  const conteudo = (
    <main className="conta">
      <section className="conta-card" aria-label={sessao ? "Perfil" : undefined} aria-labelledby={sessao ? undefined : "conta-titulo"}>
        <div className="conta-cabecalho">
          {voltar && (
            <button type="button" className="conta-alternar perfil-voltar" onClick={voltar}>
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none"
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 5l-7 7 7 7M3 12h18" />
              </svg>
              Voltar
            </button>
          )}
          {!sessao && <h1 id="conta-titulo" className="no-m">
            {criando ? "Criar conta" : "Entrar"}
          </h1>}
        </div>

        {!authConfigurado ? (
          <p className="conta-status no-m">Configure o Supabase no arquivo .env.local para acessar sua conta.</p>
        ) : carregando ? (
          <Carregamento compacto icone="perfil" mensagem="Verificando sua sessão…" />
        ) : sessao ? (
          <>
            {!perfil && <Carregamento parcial icone="perfil" mensagem="Carregando seu perfil…" />}
            {perfil?.erro && <p role="alert">{perfil.erro}</p>}
            {perfil && !perfil.erro && (
              <Suspense fallback={<Carregamento parcial icone="perfil" mensagem="Carregando seu perfil…" />}>
                <Perfil perfil={perfil} aoSalvar={aoSalvar} sair={encerrarSessao} saindo={ocupado} />
              </Suspense>
            )}
            <Importacao key={sessao.user.id} dono={sessao.user.id} />
            {perfil?.erro && <button type="button" disabled={ocupado} onClick={encerrarSessao}>
              Sair da conta
            </button>}
          </>
        ) : (
          <>
            <form className="conta-form" onSubmit={enviarFormulario}>
              <label htmlFor="conta-email">E-mail</label>
              <input id="conta-email" name="email" type="email" autoComplete="email" required />

              <label htmlFor="conta-senha">Senha</label>
              <input
                key={criando ? "cadastro" : "login"}
                id="conta-senha"
                name="senha"
                type="password"
                autoComplete={criando ? "new-password" : "current-password"}
                minLength={criando ? 6 : undefined}
                required
              />

              <button type="submit" className="conta-enviar" disabled={ocupado}>
                {ocupado ? "Aguarde…" : criando ? "Criar conta" : "Entrar"}
              </button>
            </form>
            <button
              type="button"
              className="conta-alternar"
              disabled={ocupado}
              onClick={() => {
                setCriando(!criando);
                setErro("");
                setMensagem("");
              }}
            >
              {criando ? "Já tenho conta" : "Criar uma conta"}
            </button>
          </>
        )}

        {mensagem && !sessao && <p className="conta-status no-m" role="status">{mensagem}</p>}
        {erro && <p className="conta-status conta-erro no-m" role="alert">{erro}</p>}
      </section>
    </main>
  );

  return voltar ? <JanelaPerfil voltar={voltar}>{conteudo}</JanelaPerfil> : conteudo;
}
