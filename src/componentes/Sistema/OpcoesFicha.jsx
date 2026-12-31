import { nomeMaestrias } from "../../services/modelos.js";

// A lista recebida determina quais valores são válidos em cada seletor.
export default function OpcoesFicha({ modelo, lista, catalogos = false }) {
    const restantes = new Map(Object.entries(lista));
    const secoes = [];
    function agrupar(nome, ids) {
        const opcoes = [];
        for (const chave of ids) {
            const id = String(chave);
            if (!restantes.has(id)) continue;
            opcoes.push(<option key={id} value={id}>{restantes.get(id)}</option>);
            restantes.delete(id);
        }
        if (opcoes.length) secoes.push(<optgroup key={secoes.length} label={nome}>{opcoes}</optgroup>);
    }

    if (catalogos) {
        for (const campo of modelo.campos) {
            if (campo.catalogo) agrupar(campo.nome, campo.catalogo.map(o => o.id));
        }
    } else {
        const { status, atributos, myMaster } = modelo.grupos;
        agrupar("Status", ["vida%", "PV", "PVMAX", ...(status[0]?.regras?.barras ?? []).flatMap(b => [b.id,b.id+"MAX"]),
            ...(status[0]?.regras?.campos ?? []).map(c => c.id)]);
        for (const [nome, tabelas] of [["Atributos", atributos], [nomeMaestrias(modelo), myMaster]]) {
            for (const tabela of tabelas) {
                const titulo = tabelas.length > 1 ? nome + " · " + tabela.nome : nome;
                agrupar(titulo, tabela.valores.map(v => v.id));
            }
        }
        agrupar("Dados do personagem", modelo.campos.map(c => c.id));
        agrupar("Inventário", ["equipado", "peso"]);
        agrupar("Outros campos", [...restantes.keys()].filter(id => id && id !== "livre"));
    }

    return <>
        {Array.from(restantes, ([id, nome]) => <option key={id} value={id}>{nome}</option>)}
        {secoes}
    </>;
}
