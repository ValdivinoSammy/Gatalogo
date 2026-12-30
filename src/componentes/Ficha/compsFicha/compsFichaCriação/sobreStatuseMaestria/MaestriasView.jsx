import { useDeslize } from "../../../../movimento.js";
import Busca from "../../../../Busca.jsx";
import { useState } from "react";
import { filtrarMaestrias } from "../../../../../services/fichaBase.js";
import Icone from "../../../../Icone.jsx";
import "./editMaestrias.css";

export default function ListaMaestrias({ itens, alterar, remover, filtro, filtrar, modelo }) {
    const deslize = useDeslize();
    const [local, setLocal] = useState({});
    const { busca = "", comBonus = false } = filtro ?? local;
    const aplicar = filtrar ?? setLocal;
    const setBusca = texto => aplicar({ busca: texto, comBonus });
    const setComBonus = ativo => aplicar({ busca, comBonus: ativo });
    const [emEdicao, setEmEdicao] = useState(null);
    const resultados = new Set(filtrarMaestrias(itens, busca, comBonus));
    // Não remova a linha enquanto a pessoa apaga o valor para digitar outro.
    const filtradas = itens.filter(m => resultados.has(m) || m.id === emEdicao);

    if (!itens.length) return <p className="maestria-vazia">Nenhuma maestria adicionada.</p>;

    return (
        <div className="lista-maestrias">
            <div className="maestrias-filtro">
                <Busca titulo="Pesquisar maestrias" valor={busca} alterar={setBusca} />
                {!modelo && <div ref={deslize}>
                    <button aria-pressed={!comBonus} onClick={() => setComBonus(false)}>Todas</button>
                    <button aria-pressed={comBonus} onClick={() => setComBonus(true)}>Com bônus</button>
                </div>}
            </div>
            {!filtradas.length && <p role="status">Nenhuma maestria encontrada.</p>}
            {filtradas.map(m => (
                <div className="maestria-linha" key={m.id}>
                    {remover ? <input aria-label="Nome da maestria" maxLength={40} placeholder="Nome da maestria"
                        value={m.nome} onChange={e => alterar(m.id, "nome", e.target.value)} /> : <span>{m.nome}</span>}
                    {!modelo && (alterar ? <input type="number"
                        onFocus={() => setEmEdicao(m.id)} onBlur={() => setEmEdicao(null)} aria-label={"Bônus de " + m.nome} value={m.bonus}
                        onChange={e => alterar(m.id, "bonus", e.target.value)} />
                        : <strong>{Number(m.bonus) > 0 && "+"}{m.bonus}</strong>)}
                    {remover && <button aria-label={"Remover maestria " + m.nome} onClick={() => remover(m.id)}>
                        <Icone nome="menos" />
                    </button>}
                </div>
            ))}
        </div>
    );
}
