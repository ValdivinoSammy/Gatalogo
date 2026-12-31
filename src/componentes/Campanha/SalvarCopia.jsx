import { abrirPeloBotao } from "../movimento.js";
import { useContext, useRef, useState } from "react";
import { FichaContext } from "../../contexts/FichaContext.jsx";

export default function SalvarCopia({ sala, ficha, modelo, ocupado }) {
  const { banco } = useContext(FichaContext);
  const janela = useRef(null);
  const [estado, mudar] = useState("");
  const salvando = estado === "salvando";

  async function confirmar() {
    if (salvando) return;
    mudar("salvando");
    try {
      await banco.copiarDaCampanha(sala, ficha.id, modelo);
      mudar("salva");
      janela.current?.close();
    } catch {
      mudar("erro");
    }
  }

  return <>
    <button className="cp-claro" disabled={ocupado || salvando} onClick={e => {
      mudar("");
      abrirPeloBotao(janela.current, e.currentTarget);
    }}>Salvar em Minhas Fichas</button>
    {estado === "salva" && <p role="status">Cópia salva em Minhas Fichas.</p>}
    <dialog className="convites-modal" ref={janela} aria-label="Salvar em Minhas Fichas"
      onCancel={e => { if (salvando) e.preventDefault(); }}>
      <h2>Salvar uma cópia de {ficha.dados.personagemInfos.nome}?</h2>
      <p>A cópia inclui as tabelas visíveis e as imagens. Alterações futuras na campanha e na biblioteca serão <strong>independentes</strong>.</p>
      {estado === "erro" && <p role="alert">Não foi possível confirmar o salvamento. Confira Minhas Fichas antes de tentar novamente.</p>}
      <div className="convites-acoes">
        <button disabled={salvando} onClick={() => janela.current.close()}>Cancelar</button>
        <button disabled={salvando} onClick={confirmar}>{salvando ? "Salvando…" : "Salvar cópia"}</button>
      </div>
    </dialog>
  </>;
}
