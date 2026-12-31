import { useEffect, useMemo, useState } from "react";
import { bancoDeFichas, mensagemBanco } from "../../services/banco.js";

export default function Importacao({ dono }) {
  const banco = useMemo(() => bancoDeFichas(dono), [dono]);
  const [fichas, setFichas] = useState([]);
  const [selecionadas, setSelecionadas] = useState([]);
  const [aberta, setAberta] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [mensagem, setMensagem] = useState("");

  useEffect(() => {
    let ativo = true;
    banco.fichasPendentes()
      .then(lista => { if (ativo) setFichas(lista); })
      .catch(() => { if (ativo) setMensagem("Não foi possível conferir as fichas deste navegador."); });
    return () => { ativo = false; };
  }, [banco]);

  function fechar() {
    setAberta(false);
    setSelecionadas([]);
  }

  async function importar() {
    setOcupado(true);
    setMensagem("");
    try {
      const total = await banco.importar(selecionadas);
      setMensagem(total === 0 ? "As fichas já foram importadas." :
        total === 1 ? "1 ficha importada." : total + " fichas importadas.");
    } catch (erro) {
      setMensagem("A importação foi interrompida. Confira suas fichas e coleções. " + mensagemBanco(erro));
    } finally {
      fechar();
      try {
        setFichas(await banco.fichasPendentes());
      } catch {
        setFichas([]);
        setMensagem("Reabra o perfil para conferir as fichas pendentes.");
      }
      setOcupado(false);
    }
  }

  return (
    <>
      {fichas.length > 0 && (aberta ? (
        <fieldset className="conta-form conta-importacao" disabled={ocupado}>
          <legend>Importar fichas locais</legend>
          <p className="no-m">Escolha suas fichas para copiar para esta conta. As <strong>originais continuarão neste navegador</strong>.</p>
          {fichas.map(({ id, personagemInfos }) => (
            <label key={id}>
              <input type="checkbox" checked={selecionadas.includes(id)}
                onChange={evento => setSelecionadas(evento.target.checked
                  ? [...selecionadas, id] : selecionadas.filter(item => item !== id))} />
              {personagemInfos?.nome || "Sem nome"}
            </label>
          ))}
          <button type="button" className="conta-enviar" disabled={!selecionadas.length} onClick={importar}>
            {ocupado ? "Importando…" : "Importar selecionadas (" + selecionadas.length + ")"}
          </button>
          <button type="button" onClick={fechar}>Cancelar</button>
        </fieldset>
      ) : (
        <button type="button" className="conta-alternar" disabled={ocupado}
          onClick={() => { setAberta(true); setMensagem(""); }}>Importar fichas locais</button>
      ))}
      {mensagem && <p className="conta-status no-m" role="status">{mensagem}</p>}
    </>
  );
}
