import ValorRegra from "../../../../Sistema/ValorRegra.jsx";
import { useDeslize } from "../../../../movimento.js";
import Busca from "../../../../Busca.jsx";
import { ContextoTestes } from "../../../../Sistema/ContextoTestes.js";
import { Fragment, useContext, useState } from "react";
import { filtrarMaestrias } from "../../../../../services/fichaBase.js";
import Icone from "../../../../Icone.jsx";
import "./editMaestrias.css";

export default function ListaMaestrias({ titulo="Maestrias", itens, alterar, remover, filtro, filtrar, modelo }) {
    const painel = useContext(ContextoTestes);
    const testes = !modelo && painel?.controle(itens[0]) ? painel : null;
    const deslize = useDeslize();
    const [local, setLocal] = useState({});
    const { busca = "", comBonus = false } = filtro ?? local;
    const aplicar = filtrar ?? setLocal;
    const setBusca = texto => aplicar({ busca: texto, comBonus });
    const setComBonus = ativo => aplicar({ busca, comBonus: ativo });
    const [emEdicao, setEmEdicao] = useState(null);
    const resultados = new Set(filtrarMaestrias(itens, busca, comBonus, painel?.ativos));
    // Não remova a linha enquanto a pessoa apaga o valor para digitar outro.
    const filtradas = itens.filter(m => resultados.has(m) || m.id === emEdicao);

    if (!itens.length) return <p className="maestria-vazia">Esta tabela ainda está vazia.</p>;

    return (
        <div className="lista-maestrias">
            <div className="maestrias-filtro">
                <Busca titulo={"Pesquisar em "+titulo} valor={busca} alterar={setBusca} />
                {!modelo && <div ref={deslize}>
                    <button aria-pressed={!comBonus} onClick={() => setComBonus(false)}>{titulo==="Maestrias"?"Todas":"Ver tudo"}</button>
                    <button aria-pressed={comBonus} onClick={() => setComBonus(true)}>Com bônus</button>
                </div>}
            </div>
            {testes && <div className="orientacao-maestria">
                {testes.ajuda}
                {testes.editando && <small>Salve a ficha para rolar na campanha.</small>}
            </div>}
            {!filtradas.length && <p role="status">Nenhum resultado.</p>}
            {filtradas.map(m => {
                const teste = testes?.controle(m);
                return (
                    <Fragment key={m.id}>
                    <div className="maestria-linha">
                        {remover ? <input aria-label={titulo==="Maestrias"?"Nome da maestria":"Nome em "+titulo} maxLength={40} placeholder={titulo==="Maestrias"?"Nome da maestria":"Nome"}
                            value={m.nome} onChange={e => alterar(m.id, "nome", e.target.value)} /> : <span>{m.nome}</span>}
                        {teste?.atributo && (teste.escolher ?
                            <select className="atributo-teste" aria-label={"Atributo de " + m.nome}
                                disabled={teste.ocupado} value={teste.atributo.id} onChange={e => teste.escolher(e.target.value)}>
                                {teste.atributos.map(a => <option key={a.id} value={a.id}>{a.nome}</option>)}
                            </select> : <span className="atributo-teste">{teste.atributo.nome}</span>)}
                        {!modelo && (alterar ? <div className="bonus-editavel"><input type="number"
                            onFocus={() => setEmEdicao(m.id)} onBlur={() => setEmEdicao(null)} aria-label={"Bônus de " + m.nome} value={m.bonus}
                            onChange={e => alterar(m.id, "bonus", e.target.value)} />
                                <ValorRegra edicao campo={m.id}/></div>
                            : <ValorRegra campo={m.id}><strong>{Number(m.bonus) > 0 && "+"}{m.bonus}</strong></ValorRegra>)}
                        {teste?.jogar && <button type="button" className="dado-maestria" disabled={teste.ocupado}
                            aria-label={"Rolar " + m.nome} title={"Rolar " + m.nome} onClick={teste.jogar}>
                            <Icone nome="dado" tamanho={21}/>
                        </button>}
                        {teste?.iniciativa && <small>Ver combate</small>}
                        {remover && <button aria-label={"Remover " + m.nome} onClick={() => remover(m.id)}>
                            <Icone nome="menos" />
                        </button>}
                    </div>
                    {teste?.erro && <small role="alert">{teste.erro}</small>}
                    </Fragment>
                );
            })}
        </div>
    );
}
