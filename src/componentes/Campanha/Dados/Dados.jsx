import Ajuda from "../../Sistema/Ajuda.jsx";
import Segurar from "../../Segurar.jsx";
import Icone from "../../Icone.jsx";
import { useEffect, useState } from "react";
import { mensagemBanco } from "../../../services/banco.js";
import { excluirBuild, formula, limite, listarBuilds, rolar, salvarBuild, tipos } from "./rolagens.js";
import Resultado from "./Resultado.jsx";

const silhuetas = {
  4: "M16 2 30 28H2Z",
  6: "M4 4H28V28H4Z",
  8: "M16 1 29 16 16 31 3 16Z",
  10: "M16 1 30 12 26 25 16 31 6 25 2 12Z",
  12: "M16 1 31 12 25 29H7L1 12Z",
  20: "M16 1 29 8V24L16 31 3 24V8Z",
  100: "M10 2H22L30 10V22L22 30H10L2 22V10Z",
};

function Editor({ sala, ficha, leitura }) {
  const [lista, setLista] = useState(null);
  const [dados, setDados] = useState([]);
  const [bonus, setBonus] = useState("0");
  const [edicao, setEdicao] = useState(null);
  const [nome, setNome] = useState("");
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const valido = dados.length && Number.isInteger(+bonus) && Math.abs(+bonus) <= 2147483647;

  useEffect(() => {
    let ativo = true;
    listarBuilds(sala,ficha).then(itens => {
      if (ativo) setLista(itens);
    }).catch(e => { if (ativo) setErro(mensagemBanco(e)); });
    return () => { ativo = false; };
  }, [sala,ficha]);

  function quantidade(d) {
    return dados.filter(x => x === d).length;
  }

  function definir(d, n) {
    const outros = dados.filter(x => x !== d);
    const qtd = Math.max(0, Math.min(limite-outros.length,Math.floor(n)));
    setDados([...outros,...Array(qtd).fill(d)].sort((a,b) => a-b));
  }

  async function executar(acao) {
    if (ocupado) return;
    setOcupado(true);
    setErro("");
    try {
      await acao();
    } catch (e) {
      setErro(mensagemBanco(e));
    } finally {
      setOcupado(false);
    }
  }

  function jogar(id) {
    executar(async () => setResultado(await rolar(sala,ficha,dados,+bonus,id)));
  }

  function editar(item) {
    setNome(item?.nome ?? "");
    setEdicao(item ?? {});
    if (item) {
      setDados(item.dados);
      setBonus(String(item.bonus));
    }
  }

  function salvar(e) {
    e.preventDefault();
    executar(async () => {
      const nova = await salvarBuild(sala,ficha,edicao.id,{nome:nome.trim(),dados,bonus:+bonus});
      setLista(antes => [...antes.filter(x => x.id !== nova.id),nova].sort((a,b) => a.nome.localeCompare(b.nome)));
      setEdicao(null);
    });
  }

  function apagar(id) {
    return executar(async () => {
      await excluirBuild(id);
      setLista(antes => antes.filter(x => x.id !== id));
      if (edicao?.id === id) setEdicao(null);
    });
  }

  return (
    <div className="dados-corpo">
      {!ficha && <p><strong>Privado</strong> · Estas rolagens ficam fora do <Ajuda termo tema="rolagens" passo="historico" texto="histórico"/>.</p>}
      {leitura && <p><Ajuda termo tema="rolagens" passo="historico" texto="Teste secreto"/> · Só você vê o resultado. A rolagem <strong>entra no histórico</strong> desta ficha.</p>}
      <fieldset disabled={ocupado}>
        <legend>{edicao ? edicao.id ? "Editar build" : "Nova build" : "Rolagem livre"}</legend>
        <div className="dados-tipos">
          {tipos.map(d => (
            <button key={d} aria-label={"Adicionar D"+d} className="cp-claro"
              disabled={dados.length >= limite} onClick={() => definir(d, quantidade(d)+1)}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <path d={silhuetas[d]} />
                <text x="16" y={d===4 ? 23 : 20}>{d}</text>
              </svg>
              D{d}
            </button>
          ))}
        </div>
        {tipos.filter(d => quantidade(d)).map(d => (
          <div className="dados-linha" key={d}>
            <b>D{d}</b>
            <div className="dados-contador">
              <button className="cp-claro" aria-label={"Remover um D"+d} onClick={() => definir(d,quantidade(d)-1)}>−</button>
              <input type="number" min="0" max={limite} aria-label={"Quantidade de D"+d} value={quantidade(d)}
                onFocus={e => e.target.select()}
                onChange={e => { if (e.target.value !== "") definir(d,Number(e.target.value)); }} />
              <button className="cp-claro" aria-label={"Mais um D"+d} disabled={dados.length >= limite}
                onClick={() => definir(d,quantidade(d)+1)}>+</button>
            </div>
          </div>
        ))}
        {dados.length === limite && <p>Limite de {limite} dados por rolagem.</p>}
        <label className="dados-linha">Modificador
          <input type="number" step="1" value={bonus} onChange={e => setBonus(e.target.value)} />
        </label>
        <div className="dados-linha">
          <b>{formula(dados,+bonus)}</b>
          <button className="cp-link" onClick={() => { setDados([]); setBonus("0"); }}>Limpar</button>
        </div>
        {edicao ? (
          <form onSubmit={salvar}>
            <label>Nome da build
              <input maxLength={60} placeholder="Ex. Corte flamejante" required value={nome} onChange={e => setNome(e.target.value)} />
            </label>
            <div className="dados-linha">
              <button type="button" className="cp-claro" onClick={() => setEdicao(null)}>Cancelar</button>
              <button disabled={!valido || !nome.trim()}>Salvar build</button>
            </div>
          </form>
        ) : (
          <div className="dados-acoes">
            <button disabled={!valido} onClick={() => jogar()}>Rolar dados</button>
            {!leitura && <button disabled={!lista} className="cp-claro" onClick={() => editar(null)}><Icone nome="mais" /> Criar build</button>}
          </div>
        )}
        {!edicao && <small><Ajuda termo tema="rolagens" passo="builds" texto="O que é uma build?"/></small>}
        {erro && <p role="alert">{erro}</p>}
        {lista?.length > 0 && !edicao && <>
          <h4>{leitura ? "Builds da ficha" : "Minhas builds"}</h4>
          {lista.map(item => (
            <div className="dados-build" key={item.id}>
              <div className="dados-linha">
                <div><b>{item.nome}</b><br />{formula(item.dados,item.bonus)}</div>
                <button onClick={() => jogar(item.id)}>Rolar</button>
              </div>
              {!leitura && <div className="build-acoes">
                <button type="button" onClick={() => editar(item)}><Icone nome="editar" tamanho={16} /> Editar</button>
                <Segurar direto className="build-excluir" confirmar={() => apagar(item.id)}
                  icone={<Icone nome="excluir" tamanho={16} />} />
              </div>}
            </div>
          ))}
        </>}
      </fieldset>
      {resultado && <Resultado resultado={resultado} fechar={() => setResultado(null)} />}
    </div>
  );
}

export default function Dados({ sala, ficha = null, leitura = false }) {
  const [aberto, setAberto] = useState(false);
  return (
    <details className={"dados-painel " + (ficha ? "dados-ficha" : "cp-painel")}
      onToggle={e => setAberto(e.currentTarget.open)}>
      <summary>
        <svg viewBox="0 0 32 32" aria-hidden="true">
          <path d={silhuetas[20]} />
          <path d="M16 1 6 22H26ZM3 8l13 4 13-4M6 22l10 9 10-9" />
        </svg>
        {ficha ? "Rolagem de dados" : "Dados do mestre"}
      </summary>
      {aberto && <Editor {...{ sala,ficha,leitura }} />}
    </details>
  );
}
