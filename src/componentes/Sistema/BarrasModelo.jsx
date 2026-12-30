import BarraProgresso from "../BarraDeProgresso/BarraProgresso.jsx";
import Icone from "../Icone.jsx";

export default function BarrasModelo({ tabela, mudar, previa }) {
    const { regras, valores } = tabela;
    const extras = regras.barras ?? [];
    const vida = { id: "PV", nome: "Vida", cor: regras.corVida ?? "#bc4566", inicial: valores.PV };
    function atualizar(barra, dados) {
        if (barra.id === "PV") {
            const nova = { ...barra, ...dados };
            mudar({ regras: { ...regras, corVida: nova.cor }, valores: { PV: nova.inicial, PVMAX: nova.inicial } });
        } else {
            mudar({ regras: { ...regras, barras: extras.map(b => b === barra ? { ...b, ...dados } : b) } });
        }
    }

    function adicionar() {
        const nova = { id: crypto.randomUUID(), nome: "", inicial: 8, cor: "#7661c9" };
        mudar({ regras: { ...regras, barras: [...extras, nova] } });
    }

    return (
        <>
            <div className="base-titulo">
                <h2>Status</h2>
                {!previa && <button onClick={adicionar}><Icone nome="mais" /> Adicionar barra</button>}
            </div>
            {[vida, ...extras].map(b => (
                <div className="base-recurso" key={b.id}>
                    <BarraProgresso campo={b.id} titulo={b.nome || "Nova barra"} cor={b.cor}
                        status={previa ? valores : { [b.id]: b.inicial, [b.id + "MAX"]: b.inicial }} />
                    {previa ? <div className="base-opcoes">
                        {["", "MAX"].map(sufixo => {
                            const chave = b.id + sufixo;
                            return <label key={chave}>{sufixo ? "Máximo" : "Atual"}
                                <input type="number" min="0" value={valores[chave]}
                                    max={sufixo ? undefined : valores[b.id + "MAX"]}
                                    onChange={e => mudar({ valores: { ...valores, [chave]: e.target.value } })} />
                            </label>;
                        })}
                    </div> : <div className="base-opcoes">
                        {b.id !== "PV" && <label>Nome da barra
                            <input maxLength={36} placeholder="Ex. Sanidade" value={b.nome}
                                onChange={e => atualizar(b, { nome: e.target.value })} />
                        </label>}
                        <label>Valor inicial
                            <input min="0" type="number" value={b.inicial} onChange={e => atualizar(b, { inicial: e.target.value })} />
                        </label>
                        <label>Cor <input type="color" value={b.cor} onChange={e => atualizar(b, { cor: e.target.value })} /></label>
                        {b.id !== "PV" && <button className="ms-remover" aria-label={"Remover barra " + b.nome}
                            onClick={() => mudar({ regras: { ...regras, barras: extras.filter(item => item !== b) } })}>
                            <Icone nome="menos" />
                        </button>}
                    </div>}
                </div>
            ))}
        </>
    );
}
