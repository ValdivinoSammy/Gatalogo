import ValorRegra from "../../../../Sistema/ValorRegra.jsx";
import { atributosPadrao, MIN_ATRIBUTOS, MAX_ATRIBUTOS } from "../../../../../services/fichaBase.js";

export default function Atributos({ modelo, configurar, valores: atributos, setValores: setAtributos, regras, setRegras }) {
    function mudar(indice, campo, valor) {
        setAtributos(lista => lista.map((item, i) => i === indice ? { ...item, [campo]: valor } : item));
    }

    return (
        <>
            <div className="base-titulo">
                <h2>Atributos</h2>
                {configurar && <div className="base-opcoes">
                    <label>Quantidade
                        <select value={atributos.length} onChange={e => setAtributos(atributosPadrao(Number(e.target.value), atributos).map(a => modelo && !a.id ? { ...a, id: crypto.randomUUID() } : a))}>
                            {Array.from({ length: MAX_ATRIBUTOS - MIN_ATRIBUTOS + 1 }, (_, i) =>
                                <option key={i}>{i + MIN_ATRIBUTOS}</option>)}
                        </select>
                    </label>
                    <label>Máximo
                        <input type="number" min="0" placeholder="Livre" value={regras.maxAtributo ?? ""}
                            onChange={e => setRegras({ ...regras, maxAtributo: e.target.value === "" ? null : Number(e.target.value) })} />
                    </label>
                </div>}
                {!configurar && regras.maxAtributo != null && <span>0 a {regras.maxAtributo} pontos</span>}
            </div>
            <div className="base-atributos">
                {atributos.map(({ id, nome, valor }, i) => (
                    <div key={i}>
                        {configurar ? <input className="base-nome" aria-label={"Nome do atributo " + (i + 1)}
                            maxLength={25} value={nome} onChange={e => mudar(i, "nome", e.target.value)} />
                            : <strong>{nome}</strong>}
                        {!modelo && <input type="number" aria-label={"Valor de " + nome} min="0" max={regras.maxAtributo ?? undefined}
                            value={valor} onChange={e => mudar(i, "valor", e.target.value)} />}
                        {!modelo && <ValorRegra edicao campo={id}/>}
                    </div>
                ))}
            </div>
        </>
    );
}
