import { useDeslize } from "../../../movimento.js";
import ResumoJogador from "./ResumoJogador.jsx";
import Descricao from "./Descricao.jsx";
import { useContext, useState } from "react";
import { FichaContext } from "../../../../contexts/FichaContext.jsx";
import { abasFixas } from "../../../../services/tabelasFicha.js";
import Atributos from "./sobreAtributos/Atributos.jsx";
import Maestrias from "./sobreStatuseMaestria/Maestrias.jsx";
import Inventario from "./sobreInventario/Inventario.jsx";
import Status from "./sobreStatuseMaestria/Status.jsx";
import Tabelas from "./Tabelas.jsx";
import "./fichaBase.css";

const editores = { atributos: Atributos, myMaster: Maestrias, status: Status, inventario: Inventario };

export default function FichaGeral({ setFichaShow, modoEdicao }) {
    const deslize = useDeslize();
    const [aba, setAba] = useState("atributos");
    const [ativas, setAtivas] = useState({});
    const [filtros, setFiltros] = useState({});
    const { personagemInfos, setpersonagemInfos, grupos, setGrupos, fichaEmEdicao, salvarFichaAtual, salvando, erroSalvar } = useContext(FichaContext);
    const [favorita, setFavorita] = useState(Boolean(fichaEmEdicao?.favoritar));
    const configurar = !modoEdicao && !fichaEmEdicao;
    const tabelas = grupos[aba] ?? [];
    const atual = tabelas.find(t => t.id === ativas[aba]) ?? tabelas[0];
    const Editor = editores[aba];

    function alterar(campo, valor) {
        setGrupos(prev => ({
            ...prev, [aba]: prev[aba].map(t => t.id === atual.id
                ? { ...t, [campo]: typeof valor === "function" ? valor(t[campo]) : valor } : t),
        }));
    }

    return (
        <div className="ficha-geral ficha-base">
            <nav className="ficha-abas" ref={deslize} aria-label="Seções da ficha">
                {Object.entries(abasFixas).map(([tipo, nome]) => (
                    <button key={tipo} aria-pressed={aba === tipo} onClick={() => setAba(tipo)}>{nome}</button>
                ))}
            </nav>
            {aba === "descri" ? (
                <Descricao texto={personagemInfos.descri}
                    alterar={descri => setpersonagemInfos(prev => ({ ...prev, descri }))} />
            ) : <>
                <Tabelas tipo={aba} tabelas={tabelas} atual={atual} configurar={configurar}
                    selecionar={id => setAtivas(prev => ({ ...prev, [aba]: id }))}
                    substituir={lista => setGrupos(prev => ({ ...prev, [aba]: lista }))} />
                <section className="base-secao" aria-label={abasFixas[aba]}>
                    <Editor key={atual.id} configurar={configurar} valores={atual.valores}
                        setValores={valor => alterar("valores", valor)}
                        regras={atual.regras} setRegras={valor => alterar("regras", valor)}
                        filtro={filtros[atual.id]} filtrar={filtro => setFiltros(prev => ({ ...prev, [atual.id]: filtro }))} />
                </section>
            </>}
            <ResumoJogador grupos={grupos} ativas={ativas} setAtivas={setAtivas} abrir={setAba} />
            {erroSalvar && <p className="base-erro" role="alert">{erroSalvar}</p>}
            <div className="save-ficha">
                <label className="check-line">
                    <input type="checkbox" checked={favorita} onChange={e => setFavorita(e.target.checked)} />
                    Favoritar ficha
                </label>
                <button disabled={salvando} onClick={async () => {
                    if (await salvarFichaAtual(favorita)) setFichaShow("FichaGerenciamento");
                }}>{salvando ? "Salvando…" : "Salvar ficha"}</button>
            </div>
        </div>
    );
}
