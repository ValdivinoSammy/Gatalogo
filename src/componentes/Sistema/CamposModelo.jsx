import Icone from "../Icone.jsx";
import { campoNovo, tiposCampo } from "../../services/modelos.js";

export function CamposModelo({ campos, atualizar, sugestoes = [] }) {
    function mudar(id, dados) {
        atualizar(campos.map(c => c.id === id ? { ...c, ...dados } : c));
    }
    return (
        <div className="ms-campos">
            {sugestoes.length > 0 && <div className="ms-sugestoes">
                {sugestoes.map(([nome, tipo]) => (
                    <button key={nome} className="ms-secundario" disabled={campos.some(c => c.nome === nome)}
                        onClick={() => atualizar([...campos, campoNovo(nome, tipo)])}>
                        <Icone nome="mais" tamanho={15} /> {nome}
                    </button>
                ))}
            </div>}
            {campos.map((c, i) => (
                <div key={c.id} className="ms-linha">
                    <input aria-label={"Nome do campo " + (i + 1)} value={c.nome} maxLength={40}
                        onChange={e => mudar(c.id, { nome: e.target.value })} placeholder="Nome do campo" />
                    <select aria-label={"Tipo do campo " + (i + 1)} value={c.tipo}
                        onChange={e => mudar(c.id, { tipo: e.target.value })}>
                        {Object.entries(tiposCampo).map(([tipo, nome]) => <option key={tipo} value={tipo}>{nome}</option>)}
                    </select>
                    <button className="ms-remover" aria-label={"Remover campo " + (c.nome || i + 1)}
                        onClick={() => atualizar(campos.filter(item => item !== c))}><Icone nome="menos" /></button>
                </div>
            ))}
            <button className="ms-secundario" onClick={() => atualizar([...campos, campoNovo()])}>
                <Icone nome="mais" /> Adicionar campo
            </button>
        </div>
    );
}

export function Respostas({ campos, valores, atualizar }) {
    if (!campos.length) return null;
    return (
        <div className="ms-respostas">
            {campos.map(c => {
                const mudar = valor => atualizar({ ...valores, [c.id]: valor });
                return (
                    <label key={c.id} className={"ms-" + c.tipo}>{c.nome}
                        {c.tipo === "longo" ? <textarea rows={3} value={valores[c.id] ?? ""} onChange={e => mudar(e.target.value)} />
                            : c.tipo === "marca" ? <input type="checkbox" checked={!!valores[c.id]} onChange={e => mudar(e.target.checked)} />
                            : <input type={c.tipo === "numero" ? "number" : "text"}
                                value={valores[c.id] ?? ""} onChange={e => mudar(e.target.value)} />}
                    </label>
                );
            })}
        </div>
    );
}

export function AbaPersonalizada({ aba, mudar, excluir, instancia, atualizar }) {
    const linhas = instancia?.registros[aba.id] ?? [];
    const salvar = lista => atualizar({ registros: { ...instancia.registros, [aba.id]: lista } });
    if (instancia && !aba.repetir) {
        return <Respostas campos={aba.campos} valores={linhas[0] ?? {}} atualizar={dados => salvar([dados])} />;
    }
    if (instancia) return <>
        {linhas.map((linha, i) => (
            <section className="ms-registro" key={linha.id}>
                <div className="base-titulo">
                    <h3>{aba.nome} · {i + 1}</h3>
                    <button className="ms-remover" aria-label={"Remover registro " + (i + 1)}
                        onClick={() => salvar(linhas.filter(item => item !== linha))}><Icone nome="menos" /></button>
                </div>
                <Respostas campos={aba.campos} valores={linha}
                    atualizar={dados => salvar(linhas.map(item => item === linha ? dados : item))} />
            </section>
        ))}
        <button className="ms-secundario" onClick={() => salvar([...linhas, { id: crypto.randomUUID() }])}>
            <Icone nome="mais" /> Adicionar registro
        </button>
    </>;
    return <>
        <div className="base-titulo">
            <label>Nome da aba
                <input maxLength={30} value={aba.nome} onChange={e => mudar({ nome: e.target.value })} />
            </label>
            <button className="ms-secundario" onClick={excluir}>Excluir aba</button>
        </div>
        <label className="ms-marca">
            <input type="checkbox" checked={aba.repetir} onChange={e => mudar({ repetir: e.target.checked })} />
            Permitir vários registros, como uma lista de magias
        </label>
        <CamposModelo campos={aba.campos} atualizar={campos => mudar({ campos })} />
    </>;
}
