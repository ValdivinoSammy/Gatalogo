import { abasFixas, abrirTabelas, erroTabelas, secoes } from "./tabelasFicha.js";

export const tiposCampo = {
    texto: "Texto curto", longo: "Texto longo", numero: "Número", marca: "Caixa de seleção",
};

export function novoModelo() {
    return {
        id: crypto.randomUUID(), nome: "", livre: false, grupos: abrirTabelas(),
        campos: [], abas: [],
    };
}

export function campoNovo(nome = "", tipo = "texto") {
    return { id: crypto.randomUUID(), nome, tipo };
}

function normalizar(nome) {
    return nome.trim().toLocaleLowerCase("pt-BR");
}

function validarNomes(lista, fixos = []) {
    const nomes = new Set(fixos.map(normalizar));
    for (const item of lista) {
        const nome = normalizar(item.nome);
        if (!nome) return "Preencha todos os nomes.";
        if (nomes.has(nome)) return "O nome “" + item.nome + "” já está em uso.";
        nomes.add(nome);
    }
    return "";
}

export function nomeMaestrias(modelo) {
    return modelo?.nomeMaestrias?.trim() || abasFixas.myMaster;
}

export function validarModelo(modelo) {
    const fixas = { ...abasFixas, myMaster: nomeMaestrias(modelo) };
    if (validarNomes(Object.values(fixas).map(nome => ({nome})))) return "Escolha um nome diferente das outras abas para " + fixas.myMaster + ".";
    const erro = validarNomes(modelo.campos, ["Nome", "Idade", "Descrição", "Foto"])
        || validarNomes(modelo.abas, Object.values(fixas)) || erroTabelas(modelo.grupos);
    if (erro) return erro;
    for (const aba of modelo.abas) {
        if (!aba.campos.length) return "Adicione um campo em " + aba.nome + ".";
        const erroCampos = validarNomes(aba.campos);
        if (erroCampos) return aba.nome + " · " + erroCampos;
    }
    for (const [tipo, tabelas] of Object.entries(modelo.grupos)) {
        for (const t of tabelas) {
            const extras = t.regras.campos ?? [];
            const fixos = tipo === "status" ? ["Vida"] : tipo === "inventario" ? [] : t.valores.map(v => v.nome);
            const erroCampos = validarNomes([...fixos.map(nome => ({ nome })), ...extras]);
            if (erroCampos) return secoes[tipo] + " · " + t.nome + " · " + erroCampos;
            if (tipo === "status") {
                for (const barra of t.regras.barras ?? []) {
                    const inicial = Number(barra.inicial);
                    if (barra.inicial === "" || !Number.isFinite(inicial) || inicial < 0)
                        return t.nome + " · Confira o valor inicial de " + barra.nome + ".";
                }
                const erroBarras = validarNomes(t.regras.barras ?? [], [...fixos, ...extras.map(c => c.nome)]);
                if (erroBarras) return t.nome + " · " + erroBarras;
            }
        }
    }
    return "";
}

// Os campos do jogador só existem na instância. Cada prévia recebe uma cópia nova.
export function instanciarModelo(modelo) {
    const grupos = structuredClone(modelo.grupos);
    for (const tipo of Object.keys(secoes)) {
        grupos[tipo] = grupos[tipo].filter((t,i) => !i || !t.oculta);
        // A visibilidade pertence ao modelo. A instância só guarda os dados da ficha.
        for (const tabela of grupos[tipo]) delete tabela.oculta;
    }
    for (const t of grupos.atributos) t.valores = t.valores.map(a => ({ ...a, valor: 0 }));
    for (const t of grupos.myMaster) t.valores = t.valores.map(m => ({ ...m, bonus: 0 }));
    for (const t of grupos.inventario) t.valores = [];
    for (const t of grupos.status) {
        t.valores = { PV: Number(t.valores.PV), PVMAX: Number(t.valores.PV) };
        for (const barra of t.regras.barras ?? []) {
            t.valores[barra.id] = Number(barra.inicial);
            t.valores[barra.id + "MAX"] = Number(barra.inicial);
        }
    }
    return { grupos, respostas: {}, registros: {}, personagem: { nome: "", idade: "", descri: "" } };
}
