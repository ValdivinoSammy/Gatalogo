import { abrirPeloBotao } from "../movimento.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { mensagemBanco, resultado } from "../../services/banco.js";
import "./sino.css";

export default function Sino({ usuarioId }) {
  const janela = useRef(null);
  const consulta = useRef(0);
  const [pedidos, setPedidos] = useState([]);
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const atualizar = useCallback(async () => {
    if (!usuarioId) return;
    const numero = ++consulta.current;
    try {
      const [convites, acoes] = await Promise.allSettled([
        resultado(obterCliente().rpc("meus_convites")),
        resultado(obterCliente().rpc("pedidos_mesa")),
      ]);
      if (numero === consulta.current) {
        if (acoes.status === "fulfilled") setPedidos(acoes.value);
        if (convites.status === "fulfilled") setLista(convites.value);
        setErro(convites.status === "rejected" ? mensagemBanco(convites.reason)
          : acoes.status === "rejected" ? "Não foi possível atualizar os pedidos da mesa." : "");
      }
    } catch (e) {
      if (numero === consulta.current) setErro(mensagemBanco(e));
    }
  }, [usuarioId]);

  useEffect(() => {
    if (!usuarioId) return;
    const banco = obterCliente();
    const inicio = setTimeout(atualizar, 0);
    const canal = banco.channel("convites-" + usuarioId)
      .on("postgres_changes", {
        event: "INSERT", schema: "public", table: "convites_campanha",
        filter: "destinatario=eq." + usuarioId
      }, atualizar)
      .subscribe(estado => { if (estado === "SUBSCRIBED") atualizar(); });
    const intervalo = setInterval(() => { if (!document.hidden) atualizar(); }, 60000);
    window.addEventListener("focus", atualizar);
    window.addEventListener("gatalogo:convites", atualizar);
    return () => {
      clearTimeout(inicio);
      clearInterval(intervalo);
      window.removeEventListener("focus", atualizar);
      window.removeEventListener("gatalogo:convites", atualizar);
      banco.removeChannel(canal);
    };
  }, [atualizar, usuarioId]);

  async function responder(convite, aceitar) {
    setOcupado(true);
    setAviso("");
    try {
      await resultado(obterCliente().rpc("responder_convite", { convite_id: convite.id, aceitar }));
      setLista(atuais => atuais.filter(item => item.id !== convite.id));
      if (aceitar) window.dispatchEvent(new Event("gatalogo:campanhas"));
      setAviso(aceitar ? convite.campanha + " agora está em Minhas campanhas." : "Convite recusado.");
    } catch (e) {
      setAviso(mensagemBanco(e));
    } finally {
      atualizar();
      setOcupado(false);
    }
  }

  const total = (lista?.length || 0)+pedidos.length;
  return (
    <>
      <button className="sino-abrir" aria-haspopup="dialog"
        aria-label={"Notificações" + (total ? ", " + total + " pendentes" : "")}
        onClick={e => { setAviso(""); atualizar(); abrirPeloBotao(janela.current, e.currentTarget); }}>
        <img className="img-sino" alt="" src={import.meta.env.BASE_URL + "sim/sino.png"} />
        {total > 0 && <span>{total > 99 ? "99+" : total}</span>}
      </button>
      <dialog className="convites-modal" ref={janela} aria-labelledby="titulo-sino">
        <div className="convites-topo">
          <h2 id="titulo-sino">Notificações</h2>
          <button aria-label="Fechar notificações" onClick={() => janela.current.close()}>×</button>
        </div>
        {erro && <p role="alert">{erro}</p>}
        {aviso && <p role="status">{aviso}</p>}
        {!usuarioId ? <p>Entre na sua conta para ver os convites.</p> :
          !erro && !aviso && !total && <p>{lista ? "Nenhuma notificação pendente." : "Buscando convites…"}</p>}
        {pedidos.map(p=><article key={p.id}><strong>{p.campanha} · {p.ficha}</strong><p>{p.nome}</p><small>Revise o pedido em <strong>Ações da mesa</strong>, dentro da campanha.</small></article>)}
        {lista?.map(item => (
          <article key={item.id}>
            <p><strong>{item.convidado_por}</strong> convidou você para jogar</p>
            <h3>{item.campanha}</h3>
            <div className="convites-acoes">
              <button disabled={ocupado} onClick={() => responder(item, false)}>Recusar</button>
              <button disabled={ocupado} onClick={() => responder(item, true)}>Aceitar</button>
            </div>
          </article>
        ))}
      </dialog>
    </>
  );
}
