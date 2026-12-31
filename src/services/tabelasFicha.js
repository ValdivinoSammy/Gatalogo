import { atributosPadrao, validarTabela } from "./fichaBase.js";

export const secoes = {
    atributos: "Atributos",
    myMaster: "Maestrias",
    status: "Status",
    inventario: "Inventário",
};

export const abasFixas = { ...secoes, descri: "Descrição" };

const vida = { PV: 12, PVMAX: 12 };
const regrasIniciais = { atributos: { maxAtributo: null }, inventario: { peso: false, limiteItens: null } };

export function novaTabela(tipo, nome, origem) {
    const tabela = {
        id: crypto.randomUUID(), nome,
        regras: structuredClone(origem?.regras ?? regrasIniciais[tipo] ?? {}),
        valores: tipo === "status" ? { ...vida } : tipo === "atributos" ? atributosPadrao() : [],
    };
    if (origem) {
        tabela.valores = structuredClone(origem.valores);
        if (Array.isArray(tabela.valores)) {
            for (const item of tabela.valores) {
                if (tipo === "myMaster") item.origemId ??= item.id;
                item.id = crypto.randomUUID();
            }
        }
    }
    return tabela;
}

// O inventário continua plano para o upload, a limpeza de imagens e as permissões do Storage.
// A primeira barra permanece em dados.status para a sincronização dos aliados.
export function lerTabelas(ficha, tipo) {
    if (ficha?.grupos?.[tipo]) return ficha.grupos[tipo];
    const dados = ficha?.[tipo] ?? (tipo === "status" ? vida : tipo === "atributos" ? atributosPadrao() : []);
    const tabelas = ficha?.tabelas?.[tipo];
    if (!tabelas?.length) {
        const regras = { ...regrasIniciais[tipo] };
        if (tipo === "atributos") regras.maxAtributo = ficha?.regras?.maxAtributo ?? null;
        if (tipo === "inventario") {
            regras.peso = ficha ? ficha.regras?.peso ?? true : false;
            regras.limiteItens = ficha?.regras?.limiteItens ?? null;
        }
        return [{ id: tipo + "-base", nome: tipo === "inventario" ? "Mochila" : "Personagem",
            valores: dados, regras }];
    }
    let inicio = 0;
    return tabelas.map(({ id, nome, regras, quantidade, valores, propria, respostas }, indice) => {
        if (tipo === "status") return { id, nome, regras, propria, respostas, valores: indice === 0 ? dados : valores };
        const itens = dados.slice(inicio, inicio + quantidade);
        inicio += quantidade;
        return { id, nome, regras, propria, respostas, valores: itens };
    });
}

export function abrirTabelas(ficha) {
    const grupos = {};
    for (const tipo of Object.keys(secoes)) grupos[tipo] = lerTabelas(ficha, tipo);
    for (const t of grupos.atributos) {
        t.valores = t.valores.map((a, i) => ({ ...a, nome: a.nome?.trim() || "Atributo " + (i + 1) }));
    }
    for (const t of grupos.myMaster) {
        t.valores = t.valores.map((m, i) => ({
            ...m, id: m.id ?? crypto.randomUUID(), nome: m.nome?.trim() || "Maestria " + (i + 1),
            bonus: m.bonus === "" || m.bonus == null ? 0 : m.bonus,
        }));
    }
    return grupos;
}

export function erroTabelas(grupos) {
    for (const [tipo, titulo] of Object.entries(secoes)) {
        if (!grupos[tipo]?.length) return "Mantenha pelo menos uma tabela em " + titulo + ".";
        for (const tabela of grupos[tipo]) {
            const erro = validarTabela(tipo, tabela.valores, tabela.regras);
            if (erro) return titulo + " · " + tabela.nome + " — " + erro;
        }
    }
    return "";
}

export function salvarTabelas(grupos) {
    const tabelas = {};
    for (const tipo of Object.keys(secoes)) {
        tabelas[tipo] = grupos[tipo].map(({ id, nome, regras, valores, propria, respostas }, i) => ({
            id, nome, regras, propria, respostas,
            ...(tipo === "status" ? (i ? { valores } : {}) : { quantidade: valores.length }),
        }));
    }
    const atributos = grupos.atributos.flatMap(t => t.valores.map(a => ({
        ...a, nome: a.nome.trim(), valor: Number(a.valor),
    })));
    const myMaster = grupos.myMaster.flatMap(t => t.valores.map(m => ({
        ...m, nome: m.nome.trim(), bonus: Number(m.bonus),
    })));
    const inventario = grupos.inventario.flatMap(t => t.valores);
    return {
        tabelas, atributos, myMaster, inventario, status: grupos.status[0].valores,
        regras: { ...grupos.atributos[0].regras, ...grupos.inventario[0].regras },
        numberAtributos: atributos.length, numberDeMaster: myMaster.length, numberItens: inventario.length,
    };
}
