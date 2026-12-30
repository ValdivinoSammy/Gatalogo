import { capaValida } from "./capa.js";
import { modeloBase, iniciais, identidade } from "./baseModular.js";
import { validarModelo } from "../../services/modelos.js";

export const categorias = ["Fantasia medieval","Fantasia moderna","Investigação","Terror","Sobrevivência","Ficção científica","Cyberpunk","Pós-apocalíptico","Super-heróis","Mundo mágico","Anime","Outros"];
export const padrao = { dado: 20, quantidade: 1, modo: "soma", usar: "bonus", iniciativa: "", ordem: "desc", visibilidade: "completa", combate: true };
export const metodos = { soma: "Soma", maior: "Maior dado", sucessos: "Contar sucessos", abaixo: "Abaixo do atributo" };

export function modular() {
    const m = modeloBase();
    return { ...m, nome: "Ficha base", ativos: iniciais,
        campos: Object.entries(identidade).flatMap(([modulo,lista]) => lista.slice(1)
            .filter(([id]) => id !== "idade").map(([id,nome,tipo = "texto"]) => ({ id,nome,tipo,modulo }))) };
}

export function nova(tipo) {
    return { id: crypto.randomUUID(), tipo, nome: "", descricao: "", categorias: [], visibilidade: "privado",
        modelo: modular(), capitulos: [], regras: [], vinculos: {}, mecanica: { ...padrao } };
}

export function pendencias(item) {
    const { modelo, regras } = item;
    const campos = camposRegra(modelo);
    return regras.filter(r => !r.nome.trim() || !r.acoes.length ||
        r.condicoes.some(c => c.campo==="equipado" ? !c.item.trim() || !ativo(modelo,"equipamentos") :
            c.campo==="vida%" ? !ativo(modelo,"status") : !campos[c.campo]) ||
        r.acoes.some(a => !campos[a.alvo] || (a.fonte && !campos[a.fonte])))
        .map(r=>r.nome.trim() || "Regra sem nome");
}

export function verificar(item) {
    if (!item.nome.trim()) return "Escolha um nome.";
    if (item.capa && !capaValida(item.capa)) return "Selecione outra imagem ou remova a capa.";
    const erro = validarModelo(item.modelo);
    if (erro) return erro;
    if (item.tipo === "modelo") return "";
    const { mecanica: m, modelo } = item;
    if (m.usar !== "dados" && (!Number.isInteger(m.quantidade) || m.quantidade < 1 || m.quantidade > 1000)) return "Escolha de 1 a 1000 dados.";
    const ids = modelo.grupos.atributos[0].valores.map(a => a.id);
    if (m.modo==="abaixo" && !ativo(modelo,"atributos")) return "Ative os atributos para comparar o resultado com o atributo.";
    if (m.usar==="dados" && !ativo(modelo,"atributos")) return "Ative os atributos ou escolha uma quantidade fixa.";
    const pericias = modelo.grupos.myMaster[0].valores.map(a => a.id);
    if (m.iniciativa && (!pericias.includes(m.iniciativa) || !ativo(modelo,"myMaster"))) return "Revise a iniciativa.";
    if (pericias.some(id => item.vinculos[id] && !ids.includes(item.vinculos[id]))) return "Revise os vínculos de maestrias.";
    const revisar = pendencias(item);
    if (revisar.length) return "Revise as regras antes de salvar · " + revisar.join(", ");
    return "";
}

export const ativo = (modelo,id) => !modelo?.ativos || modelo.ativos.includes(id);
export const visiveis = m => m.abas.filter(a => ativo(m,a.id));
export const pessoais = m => m.campos.filter(c => !c.modulo || ativo(m,c.modulo));
export function camposRegra(m) {
    const opcoes = {};
    if (ativo(m,"status")) {
        opcoes.PV = "Vida";
        opcoes.PVMAX = "Vida máxima";
        for (const b of m.grupos.status[0].regras.barras ?? []) opcoes[b.id] = b.nome;
    }
    for (const tipo of ["atributos","myMaster"]) if (ativo(m,tipo))
        for (const v of m.grupos[tipo][0].valores) opcoes[v.id] = v.nome;
    for (const c of pessoais(m)) if (c.tipo === "numero") opcoes[c.id] = c.nome;
    return opcoes;
}

export function calcular(sistema, ficha, evento = "passivo") {
    const { grupos, respostas } = ficha;
    const valores = { ...respostas, ...grupos.status[0].valores };
    for (const a of grupos.atributos[0].valores) valores[a.id] = Number(a.valor);
    for (const m of grupos.myMaster[0].valores) valores[m.id] = Number(m.bonus);
    const efeitos = [];
    const comparar = c => {
        if (c.campo === "equipado") return grupos.inventario.some(t => t.valores.some(i => i.equipado && i.nome === c.item));
        const v = c.campo === "vida%" ? 100 * valores.PV / (Number(valores.PVMAX) || 1) : Number(valores[c.campo] ?? 0);
        return c.op === "<=" ? v <= c.valor : c.op === ">=" ? v >= c.valor : v === c.valor;
    };
    for (const r of sistema.regras) {
        if (r.evento !== evento || (r.condicoes.length && !(r.ou ? r.condicoes.some(comparar) : r.condicoes.every(comparar)))) continue;
        for (const a of r.acoes) efeitos.push({ nome: r.nome, alvo: a.alvo, valor: a.valor * (a.fonte ? Number(valores[a.fonte] ?? 0) : 1) });
    }
    const final = { ...valores };
    for (const e of efeitos) final[e.alvo] = Number(final[e.alvo] ?? 0) + e.valor;
    return { efeitos, final };
}

export function atributoDoTeste(sistema, ficha, id, escolha) {
    if (!ativo(sistema.modelo, "atributos")) return;
    const opcoes = ficha.grupos.atributos[0].valores;
    const fixo = sistema.vinculos[id];
    const preferido = escolha ?? ficha.vinculos?.[id];
    return opcoes.find(a => a.id === (fixo || preferido)) ?? opcoes[0];
}

export function teste(sistema, ficha, id, escolha) {
    const { final } = calcular(sistema,ficha);
    const m = sistema.mecanica;
    const atributo = atributoDoTeste(sistema, ficha, id, escolha)?.id;
    const pontos = Number(final[atributo] ?? 0);
    const n = m.usar === "dados" ? pontos : m.quantidade;
    if (!Number.isInteger(n) || n < 1 || n > 1000) throw Error("A quantidade precisa ficar entre 1 e 1000 dados.");
    return { dados: Array(n).fill(m.dado), bonus: Number(final[id] ?? 0) + (m.usar === "bonus" ? pontos : 0), pontos };
}
export function pontuar({ valores, bonus }, m, pontos) {
    if (m.modo === "sucessos") return valores.filter(v => v >= (m.limiar ?? 4)).length + bonus;
    if (m.modo === "maior") return Math.max(...valores) + bonus;
    const total = valores.reduce((a,b) => a+b,bonus);
    return m.modo === "abaixo" ? Number(total < pontos) : total;
}
