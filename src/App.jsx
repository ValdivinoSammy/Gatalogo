import Carregamento from "./componentes/Carregamento.jsx";
import { lazy, Suspense, useContext, useEffect, useState } from 'react';
import { MenuContext } from './contexts/MenuContext';
import { FichaProvider } from './contexts/FichaProvider.jsx';
import Header from './componentes/Header/Header';
import TelaInicial from './componentes/TelaInicial/TelaInicial';
import Ficha from './componentes/Ficha/Ficha';
import Campanha from './componentes/Campanha/Campanha';
import Conta from './componentes/Conta/Conta.jsx';
import { acompanharSessao, authConfigurado, obterCliente } from './services/auth.js';
import { carregarPerfil, mensagemBanco } from './services/banco.js';
import './App.css';
import './styles/semantica.css';
import './styles/interacoes.css';


const Sistemas = lazy(() => import("./componentes/Sistema/Sistemas.jsx"));

function App() {
  const { perfilAberto, setPerfilAberto, conteudoAtual, setConteudoAtual, setselectedAtual } = useContext(MenuContext);
  const [sessao, setSessao] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(authConfigurado);

  useEffect(() => {
    if (!authConfigurado) return;

    return acompanharSessao(novaSessao => {
      setSessao(novaSessao);
      setCarregandoSessao(false);
    });
  }, []);

  const usuarioId = sessao?.user.id;
  const [moderadorId, definirModerador] = useState(null);
  const moderador = !!usuarioId && usuarioId === moderadorId;
  const denuncias = conteudoAtual === "Denúncias";
  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    // O servidor retorna null para usuários comuns e uma lista (até vazia) para moderadores.
    obterCliente().rpc("moderar_estudio").then(({ data }) => {
      if (ativo) definirModerador(Array.isArray(data) ? usuarioId : null);
    });
    return () => { ativo = false; };
  }, [usuarioId]);
  const [perfil, setPerfil] = useState(null);
  const perfilAtual = perfil?.id === usuarioId ? perfil : null;

  const modoLocal = perfilAtual?.pendente;

  useEffect(() => {
    if (!usuarioId) return;
    let ativo = true;
    carregarPerfil(usuarioId)
      .then(dados => { if (ativo) setPerfil(dados); })
      .catch(erro => { if (ativo) setPerfil({ id: usuarioId, erro: mensagemBanco(erro), pendente: erro.code === "PGRST205" }); });
    return () => { ativo = false; };
  }, [usuarioId]);

  function concluirLogin(novaSessao) {
    setPerfilAberto(false);
    setSessao(novaSessao);
    if (!["Sistema","Modelos","Comunidade"].includes(conteudoAtual)) {
      setConteudoAtual("Inicio");
      setselectedAtual("Inicio");
    }
  }

  return (
    <>
      <Header moderador={moderador} usuario={sessao?.user} foto={perfilAtual?.imagem} />
      {(conteudoAtual === "Inicio" || (denuncias && !moderador)) && <TelaInicial />}
      <FichaProvider key={"fichas-" + (modoLocal ? "local" : usuarioId || "visitante")} dono={modoLocal ? null : usuarioId}>
        {conteudoAtual === "Fichas" && (
          carregandoSessao || (usuarioId && !perfilAtual) ? <Carregamento icone="fichas" mensagem="Buscando suas fichas…" /> :
          <>
            {modoLocal && <p role="status">Banco em configuração. As fichas abaixo são locais deste navegador.</p>}
            <Ficha />
          </>
        )}
      </FichaProvider>
      {conteudoAtual === "Campanhas" && (carregandoSessao
        ? <Carregamento icone="campanhas" mensagem="Buscando suas campanhas…" />
        : <Campanha key={"campanha-" + usuarioId} usuarioId={usuarioId} />)}
      {((denuncias && moderador) || ["Sistema","Modelos","Comunidade"].includes(conteudoAtual)) && (
        <Suspense fallback={<Carregamento icone="fichas" mensagem={denuncias?"Abrindo denúncias…":conteudoAtual==="Comunidade"?"Abrindo a comunidade…":"Abrindo o estúdio…"} />}>
          {carregandoSessao ? <Carregamento icone="perfil" mensagem="Verificando sua sessão…" />
            : !usuarioId ? <Conta aoEntrar={concluirLogin} />
            : <Sistemas denuncias={denuncias} comunidade={conteudoAtual==="Comunidade"} navegar={pagina=>{setConteudoAtual(pagina); setselectedAtual(pagina==="Modelos"?"Sistema":pagina);}} key={usuarioId + (denuncias ? "Denúncias" : conteudoAtual === "Comunidade" ? "Comunidade" : "Estudio")} tipo={conteudoAtual === "Modelos" ? "modelo" : "sistema"} sair={() => { setConteudoAtual("Inicio"); setselectedAtual("Inicio"); }} />}
        </Suspense>
      )}
      {(perfilAberto || conteudoAtual === "Conta") && <Conta key={"conta-" + usuarioId} voltar={perfilAberto ? () => setPerfilAberto(false) : undefined} perfil={perfilAtual} aoSalvar={setPerfil} sessao={sessao} carregando={carregandoSessao} aoEntrar={concluirLogin} />}
    </>
  )
}


export default App
