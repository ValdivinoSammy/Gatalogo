import { abrirPeloBotao, useDeslize } from "../../../movimento.js";
import { useRef, useState } from "react";
import { novaTabela, secoes } from "../../../../services/tabelasFicha.js";
import Icone from "../../../Icone.jsx";
import "./tabelas.css";

export function SeletorTabelas({ tabelas, atual, selecionar, titulo, menu }) {
    const deslize = useDeslize();
    return (
        <div ref={deslize} className="tabelas-opcoes" role="group" aria-label={"Tabelas de " + titulo}>
            {tabelas.map(t => (
                <div key={t.id} className="tabela-nome">
                    <button type="button" aria-pressed={t.id === atual.id}
                        onClick={() => selecionar(t.id)}>{t.nome}</button>
                    {t.id === atual.id && menu}
                </div>
            ))}
        </div>
    );
}

export default function Tabelas({ tipo, titulo = secoes[tipo], tabelas, atual, selecionar, configurar, livre = false, substituir }) {
    const janela = useRef(null);
    const [acao, setAcao] = useState("");
    const [nome, setNome] = useState("");
    const [erro, setErro] = useState("");
    const indice = tabelas.indexOf(atual);

    const gerenciar = configurar || (livre && atual.propria);
    const podeMoverAntes = indice > 0 && (configurar || tabelas[indice - 1].propria);

    function abrir(opcao, botao) {
        setErro("");
        setNome(opcao === "Renomear" ? atual.nome : opcao === "Duplicar" ? atual.nome.slice(0, 32) + " (cópia)" : "");
        setAcao(opcao);
        if (!janela.current.open) abrirPeloBotao(janela.current, botao);
    }

    function mover(delta) {
        const destino = indice + delta;
        if (destino < 0 || destino >= tabelas.length) return;
        const lista = tabelas.slice();
        lista.splice(indice, 1);
        lista.splice(destino, 0, atual);
        substituir(lista);
        janela.current.close();
    }

    function confirmar(e) {
        e.preventDefault();
        const texto = nome.trim();
        if (acao === "Excluir") {
            if (tabelas.length === 1) return;
            const lista = tabelas.filter(t => t !== atual);
            substituir(lista);
            selecionar(lista[Math.min(indice, lista.length - 1)].id);
        } else {
            if (!texto) return setErro("Informe um nome para a tabela.");
            if (tabelas.some(t => !(acao === "Renomear" && t === atual)
                && t.nome.localeCompare(texto, "pt-BR", { sensitivity: "base" }) === 0)) {
                return setErro("Já existe uma tabela com esse nome nesta aba.");
            }
            if (acao === "Renomear") {
                substituir(tabelas.map(t => t === atual ? { ...t, nome: texto } : t));
            } else {
                const nova = novaTabela(tipo, texto, acao === "Duplicar" ? atual : null);
                if (livre) nova.propria = true;
                substituir([...tabelas, nova]);
                selecionar(nova.id);
            }
        }
        janela.current.close();
    }

    return (
        <div className="tabelas-ficha">
            <SeletorTabelas tabelas={tabelas} atual={atual} selecionar={selecionar} titulo={titulo}
                menu={(configurar || livre) && (
                    <button type="button" aria-label={"Gerenciar tabela " + atual.nome} title="Gerenciar tabela"
                        className="tabela-menu" aria-haspopup="dialog" onClick={e => abrir("Gerenciar", e.currentTarget)}>
                        <svg width="20" height="20" aria-hidden="true" fill="currentColor">
                            {[4,10,16].map(y => <circle key={y} cx="10" cy={y} r="1.7" />)}
                        </svg>
                    </button>
                )} />
            {(configurar || livre) && <>
                <button type="button" className="tabela-nova" aria-label="Adicionar tabela" onClick={e => abrir("Adicionar", e.currentTarget)}>
                    <Icone nome="mais" /> Tabela
                </button>
                <dialog ref={janela} className="tabela-dialogo" aria-labelledby="tabela-titulo">
                    <form onSubmit={confirmar}>
                        <h3 id="tabela-titulo">{acao} tabela</h3>
                        <p>{titulo}{acao !== "Adicionar" && " · " + atual.nome}</p>
                        {acao === "Gerenciar" ? <>
                            {(gerenciar ? ["Renomear", "Duplicar"] : ["Duplicar"]).map(op => (
                                <button key={op} type="button" onClick={() => abrir(op)}>{op}</button>
                            ))}
                            {gerenciar && <>
                            <div className="tabela-ordem">
                                <button type="button" disabled={!podeMoverAntes} onClick={() => mover(-1)}>Mover antes</button>
                                <button type="button" disabled={indice === tabelas.length - 1} onClick={() => mover(1)}>Mover depois</button>
                            </div>
                            <button type="button" className="tabela-excluir" disabled={tabelas.length === 1}
                                onClick={() => abrir("Excluir")}>Excluir</button>
                            </>}
                        </> : acao === "Excluir" ?
                            <p>Todo o conteúdo desta tabela será removido da ficha. Essa ação é <strong>permanente</strong>.</p> :
                            <label>Nome da tabela
                                <input autoFocus required maxLength={40} value={nome}
                                    onChange={e => { setErro(""); setNome(e.target.value); }} />
                            </label>}
                        {erro && <p role="alert">{erro}</p>}
                        <div className="tabela-ordem">
                            <button type="button" onClick={() => janela.current.close()}>Cancelar</button>
                            {acao !== "Gerenciar" && <button type="submit" key={acao}
                                className={acao === "Excluir" ? "tabela-excluir" : "tabela-confirmar"}>{acao}</button>}
                        </div>
                    </form>
                </dialog>
            </>}
        </div>
    );
}
