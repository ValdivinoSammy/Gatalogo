export const MIN_ATRIBUTOS = 3;
export const MAX_ATRIBUTOS = 12;

export function atributosPadrao(quantidade = 5, itens = []) {
    const total = Math.min(MAX_ATRIBUTOS, Math.max(MIN_ATRIBUTOS, quantidade));
    return Array.from({ length: total }, (_, i) =>
        itens[i] ?? { nome: "Atributo " + (i + 1), valor: 0 });
}

export function validarTabela(tipo, itens, regras) {
    if (tipo === "atributos") return validarAtributos(itens, regras);
    if (tipo === "myMaster") return validarMaestrias(itens);
    if (tipo === "status") return validarStatus(itens);
    if (regras.limiteItens != null && (!Number.isInteger(Number(regras.limiteItens)) || regras.limiteItens < 0
        || totalItens(itens) > regras.limiteItens))
        return "Confira o limite de itens do inventário.";
    return "";
}

function validarAtributos(atributos, regras) {
    if (atributos.length < MIN_ATRIBUTOS || atributos.length > MAX_ATRIBUTOS)
        return "Use de 3 a 12 atributos.";
    const limite = regras.maxAtributo;
    if (limite != null && (!Number.isFinite(Number(limite)) || limite < 0))
        return "O limite dos atributos precisa ser zero ou maior.";
    for (const atributo of atributos) {
        if (!atributo.nome.trim()) return "Dê um nome a cada atributo.";
        const valor = Number(atributo.valor);
        if (atributo.valor === "" || !Number.isFinite(valor) || valor < 0 || (limite != null && valor > limite))
            return atributo.nome + (limite == null ? " precisa ter valor igual ou maior que zero." : " precisa ter valor entre 0 e " + limite + ".");
    }
    return "";
}

function validarMaestrias(myMaster) {
    for (const m of myMaster) {
        if (!m.nome.trim()) return "Dê um nome a cada maestria.";
        if (m.bonus === "" || !Number.isFinite(Number(m.bonus))) return "Confira o bônus de " + m.nome + ".";
    }
    return "";
}

function validarStatus(status) {
    for (const campo of ["PV", "MMS"]) {
        if (campo === "MMS" && status.MMSMAX == null) continue;
        const atual = status[campo], max = status[campo + "MAX"];
        if (atual === "" || max === "" || !Number.isFinite(Number(atual)) || !Number.isFinite(Number(max))
            || atual < 0 || Number(atual) > Number(max))
            return "Em Status, confira os valores de " + (campo === "PV" ? "Vida." : "Mana / Sanidade.");
    }
    return "";
}

export function totalItens(itens) {
    return itens.reduce((soma, item) => soma + Number(item.quantidade), 0);
}

function normalizar(texto) {
    return texto.trim().toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

export function filtrarMaestrias(itens, busca, comBonus, ativos) {
    const termo = normalizar(busca);
    return itens.filter(m => normalizar(m.nome).includes(termo)
        && (!comBonus || ativos?.has(m.id) || (Number.isFinite(Number(m.bonus)) && Number(m.bonus) !== 0)));
}
