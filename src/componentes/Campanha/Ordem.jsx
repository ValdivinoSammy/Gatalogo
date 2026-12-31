import { useState } from "react";
import Icone from "../Icone.jsx";
import "./ordem.css";

export default function Ordem({ mestre, c, m, mesa, comando }) {
    const [editar, abrir] = useState(false);
    const [alvo, escolher] = useState("");
    const lista = c.lista;
    const livres = mesa.filter((f) => !lista.some((i) => i.id === f.id));
    async function incluir(e) {
        e.preventDefault();
        const form = e.currentTarget;
        const dados = Object.fromEntries(new FormData(form));
        dados.oculto = !!dados.oculto;
        if (await comando("adicionar", alvo || null, dados)) {
            form.reset();
            escolher("");
        }
    }
    return (
        <>
            {mestre && (
                <div className="st-acoes">
                    <button aria-expanded={editar} onClick={() => abrir(!editar)}>
                        <Icone nome="editar" /> {editar ? "Concluir edição" : "Editar ordem"}
                    </button>
                    {editar && lista.length > 1 && (
                        <button onClick={() => comando("ordenar")}>Restaurar ordem</button>
                    )}
                </div>
            )}
            <ol className="ordem">
                {lista.map((i, n) => {
                    const mover = (pos) => comando("mover", i.id, { pos });
                    const empate =
                        mestre &&
                        m.desempate === "manual" &&
                        lista.some((x) => x !== i && x.valor === i.valor);
                    return (
                        <li
                            key={i.id}
                            aria-current={c.atual === i.id ? "step" : undefined}
                            draggable={mestre && editar}
                            onDragStart={(e) => e.dataTransfer.setData("text/plain", i.id)}
                            onDragOver={(e) => {
                                if (mestre && editar) e.preventDefault();
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                const id = e.dataTransfer.getData("text/plain");
                                if (mestre && editar && lista.some((x) => x.id === id))
                                    comando("mover", id, { pos: n });
                            }}
                        >
                            <div className="st-acoes">
                                <b>
                                    {n + 1}. {i.nome} {i.pausa ? " · Pausado" : ""}
                                    {i.oculto ? " · Oculto" : ""}
                                </b>
                                {empate && <small>Empate</small>}
                                {editar ? (
                                    <input
                                        type="number"
                                        key={i.valor}
                                        aria-label={"Iniciativa de " + i.nome}
                                        defaultValue={i.valor}
                                        onBlur={(e) => {
                                            if (
                                                e.target.value !== "" &&
                                                Number.isInteger(+e.target.value) &&
                                                +e.target.value !== i.valor
                                            )
                                                comando("valor", i.id, { valor: +e.target.value });
                                        }}
                                    />
                                ) : (
                                    <strong>{i.valor}</strong>
                                )}
                                {i.criterio != null && <small>Desempate {i.criterio}</small>}
                            </div>
                            {mestre && editar && (
                                <div className="st-acoes">
                                    <button
                                        disabled={!n}
                                        aria-label={"Subir " + i.nome}
                                        onClick={() => mover(n - 1)}
                                    >
                                        ↑
                                    </button>
                                    <button
                                        disabled={n === lista.length - 1}
                                        aria-label={"Descer " + i.nome}
                                        onClick={() => mover(n + 1)}
                                    >
                                        ↓
                                    </button>
                                    <button onClick={() => comando("pausar", i.id)}>
                                        {i.pausa ? "Retomar" : "Pausar"}
                                    </button>
                                    <button onClick={() => comando("ocultar", i.id)}>
                                        {i.oculto ? "Revelar" : "Ocultar"}
                                    </button>
                                    {c.rodada > 0 && !i.extra && (
                                        <button onClick={() => comando("extra", i.id)}>Turno extra</button>
                                    )}
                                    {c.atual === i.id && (
                                        <>
                                            <button
                                                disabled={
                                                    !lista.slice(n + 1).some((x) => !x.pausa) || i.adiado
                                                }
                                                onClick={() => comando("adiar", i.id)}
                                            >
                                                Adiar
                                            </button>
                                            <button onClick={() => comando("avancar")}>Pular turno</button>
                                        </>
                                    )}
                                    <button data-tom="perigo" onClick={() => comando("remover", i.id)}>
                                        {c.rodada ? "Remover" : "Remover e liberar"}
                                    </button>
                                </div>
                            )}
                        </li>
                    );
                })}
            </ol>
            {mestre && editar && (
                <form className="st-pilha" onSubmit={incluir}>
                    <h3>Adicionar participante</h3>
                    <div className="st-grade">
                        <label>
                            Participante
                            <select value={alvo} onChange={(e) => escolher(e.target.value)}>
                                <option value="">Avulso</option>
                                {livres.map((f) => (
                                    <option key={f.id} value={f.id}>
                                        {f.minha ? "NPC" : "Jogador"} ·{" "}
                                        {f.dados.personagemInfos.nome || "Sem nome"}
                                    </option>
                                ))}
                            </select>
                        </label>
                        {!alvo && (
                            <>
                                <label>
                                    Nome
                                    <input required name="nome" maxLength={70} />
                                </label>
                                <label>
                                    Quantidade
                                    <input
                                        type="number"
                                        required
                                        name="copias"
                                        defaultValue={1}
                                        min={1}
                                        max={30}
                                    />
                                </label>
                            </>
                        )}
                        <label>
                            Iniciativa
                            <input name="valor" required type="number" defaultValue={0} />
                        </label>
                        <label>
                            Posição
                            <select name="pos" key={lista.length} defaultValue={lista.length}>
                                {lista.map((x, j) => (
                                    <option key={x.id} value={j}>
                                        Antes de {x.nome}
                                    </option>
                                ))}
                                <option value={lista.length}>No final</option>
                            </select>
                        </label>
                    </div>
                    <label>
                        <input type="checkbox" name="oculto" /> Ocultar dos jogadores
                    </label>
                    <button>Adicionar à ordem</button>
                </form>
            )}
        </>
    );
}
