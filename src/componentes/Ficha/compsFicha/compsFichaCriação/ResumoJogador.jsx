import ValorRegra from "../../../Sistema/ValorRegra.jsx";
import { useContext } from "react";
import { ContextoTestes } from "../../../Sistema/ContextoTestes.js";
import { filtrarMaestrias } from "../../../../services/fichaBase.js";
import BarraProgresso from "../../../BarraDeProgresso/BarraProgresso.jsx";
import Icone from "../../../Icone.jsx";

function Bonus({ itens }) {
    const painel = useContext(ContextoTestes);
    const minhas = filtrarMaestrias(itens, "", true, painel?.ativos);
    if (!minhas.length) return <p className="maestria-vazia">Ainda não há bônus nesta tabela.</p>;
    return (
        <dl className="resumo-bonus">
            {minhas.map(m => {
                const teste = painel?.controle(m);
                return (
                    <div key={m.id}>
                        <dt>{teste?.jogar ? <button type="button" className="atalho-maestria" disabled={teste.ocupado}
                            onClick={teste.jogar} title={teste.atributo?.nome} aria-label={"Rolar rapidamente " + m.nome}>
                            <Icone nome="dado" tamanho={16}/>{m.nome}
                        </button> : m.nome || "Sem nome"}{teste?.erro && <small>{teste.erro}</small>}</dt>
                        <dd><ValorRegra campo={m.id}>{Number(m.bonus) > 0 && "+"}{Number(m.bonus)}</ValorRegra></dd>
                    </div>
                );
            })}
        </dl>
    );
}

function Recursos({ tabela, principal }) {
    const { valores, regras, respostas = {} } = tabela;
    const campos = (regras.campos ?? []).map(c => ({
        ...c, valor: c.tipo === "marca" ? (respostas[c.id] ? "Sim" : "Não") : respostas[c.id],
    }));
    if (valores.DEF != null) campos.push({ id: "DEF", nome: "Defesa", valor: valores.DEF });
    if (valores.MOV != null) campos.push({ id: "MOV", nome: "Movimento", valor: valores.MOV + " m" });

    return (
        <>
            <BarraProgresso campo="PV" status={valores} cor={regras.corVida} />
            {valores.MMSMAX != null && <BarraProgresso campo="MMS" status={valores} />}
            {regras.barras?.map(b => (
                <BarraProgresso key={b.id} campo={b.id} titulo={b.nome} cor={b.cor} status={valores} />
            ))}
            <dl>
                {campos.map(c => (
                    <div key={c.id}>
                        <dt>{c.nome}</dt>
                        <dd><ValorRegra campo={principal ? c.id : null}>{c.valor === "" || c.valor == null ? "—" : c.valor}</ValorRegra></dd>
                    </div>
                ))}
            </dl>
        </>
    );
}

export default function ResumoJogador({ nomeAba="Maestrias", grupos, ativas, setAtivas, abrir, secoes = ["myMaster", "status"] }) {
    function editar(evento, tipo) {
        const abas = evento.currentTarget.closest(".ficha-base").querySelector(".ficha-abas");
        abrir(tipo);
        abas.scrollIntoView({ block: "nearest" });
    }

    return (
        <div className="resumo-jogador">
            {secoes.map(tipo => {
                const tabelas = grupos[tipo];
                const tabela = tabelas.find(t => t.id === ativas[tipo]) ?? tabelas[0];
                const maestrias = tipo === "myMaster";
                const titulo = maestrias ? (nomeAba==="Maestrias"?"Minhas maestrias":nomeAba) : "Status";
                return (
                    <section key={tipo} className="bbp" aria-label={titulo}>
                        <div className="resumo-titulo">
                            <h2 className="sub-t borda-left">{titulo}</h2>
                            <button type="button" className="btn-mais-maestria"
                                aria-label={maestrias ? "Abrir "+nomeAba : "Abrir status"}
                                onClick={e => editar(e, tipo)}><Icone nome="editar" tamanho={16} /></button>
                        </div>
                        {tabelas.length > 1 && (
                            <select aria-label={"Tabela de " + (maestrias ? nomeAba : "status")}
                                value={tabela.id} onChange={e => {
                                    const id = e.target.value;
                                    setAtivas(prev => ({ ...prev, [tipo]: id }));
                                }}>
                                {tabelas.map(t => <option key={t.id} value={t.id}>{t.nome}</option>)}
                            </select>
                        )}
                        <div className="resumo-lista" key={tabela.id}>
                            {maestrias ? <Bonus itens={tabela.valores} /> : <Recursos tabela={tabela} principal={tabela===tabelas[0]} />}
                        </div>
                    </section>
                );
            })}
        </div>
    );
}
