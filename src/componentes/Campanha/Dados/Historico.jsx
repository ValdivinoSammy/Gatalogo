import { useEffect, useState } from "react";
import { obterCliente } from "../../../services/auth.js";
import { mensagemBanco, resultado } from "../../../services/banco.js";
import { Detalhamento } from "./Resultado.jsx";

export default function Historico({ sala }) {
  const [itens, setItens] = useState([]);
  const [limite, setLimite] = useState(30);
  const [erro, setErro] = useState("");
  const [confirmar, setConfirmar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [revisao, setRevisao] = useState(0);

  useEffect(() => {
    const banco = obterCliente();
    let ativo = true, ordem = 0;
    async function atualizar() {
      const atual = ++ordem;
      try {
        const lista = await resultado(banco.from("historico_rolagens").select("*").eq("sala_id",sala)
          .order("instante",{ascending:false}).order("id").limit(limite+1));
        if (ativo && atual === ordem) {
          setItens(lista);
          setErro("");
        }
      } catch (e) {
        if (ativo && atual === ordem) setErro(mensagemBanco(e));
      }
    }
    const canal = banco.channel("historico-" + sala)
      .on("postgres_changes", {event:"INSERT",schema:"public",table:"historico_rolagens",
        filter:"sala_id=eq." + sala}, atualizar)
      .subscribe(estado => { if (estado === "SUBSCRIBED") atualizar(); });
    const inicio = setTimeout(atualizar,0);
    const intervalo = setInterval(atualizar,15000);
    return () => {
      ativo = false;
      clearTimeout(inicio);
      clearInterval(intervalo);
      banco.removeChannel(canal);
    };
  }, [sala,limite,revisao]);

  async function encerrar() {
    setOcupado(true);
    try {
      await resultado(obterCliente().rpc("encerrar_historico",{sala}));
      setConfirmar(false);
      setItens([]);
      setLimite(30);
      setRevisao(x => x+1);
    } catch (e) {
      setErro(mensagemBanco(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <details className="dados-painel cp-painel" open>
      <summary>Histórico da sessão</summary>
      <div className="dados-corpo">
        {erro && <p role="alert">{erro}</p>}
        {!itens.length && !erro && <p>As rolagens das fichas aparecerão aqui. <strong>Só você</strong> vê este histórico.</p>}
        <div className="dados-log">
          {itens.slice(0,limite).map(item => (
            <article key={item.id}>
              <div className="dados-linha">
                <div><b>{item.personagem}</b> · {item.jogador}</div>
                <time dateTime={item.instante}>{new Date(item.instante).toLocaleTimeString("pt-BR")}</time>
              </div>
              <p className="dados-log-nome">{item.resultado.nome}{item.pelo_mestre && " · Pelo mestre"}</p>
              <Detalhamento resultado={item.resultado} historico />
            </article>
          ))}
          {itens.length > limite && <button onClick={() => setLimite(limite+30)}>Ver anteriores</button>}
        </div>
        {confirmar ? <>
          <p>Apagar as rolagens desta sessão? A campanha, as fichas e as builds serão mantidas.</p>
          <div className="dados-linha">
            <button className="cp-claro" disabled={ocupado} onClick={() => setConfirmar(false)}>Cancelar</button>
            <button disabled={ocupado} onClick={encerrar}>Encerrar e limpar</button>
          </div>
        </> : itens.length > 0 && <button className="cp-claro" onClick={() => setConfirmar(true)}>Encerrar histórico da sessão</button>}
      </div>
    </details>
  );
}
