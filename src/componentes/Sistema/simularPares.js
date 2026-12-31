import { atende, camposRegra, condicoesRegra, criteriosPar, expandir, origemDe, paresComuns } from "./motor.js";

// Os números da simulação vivem somente no editor. A regra compilada é a mesma da campanha.
export function simularPares(modelo, regra, entradas) {
    const pares = paresComuns(modelo, regra.par).filter(([a])=>!regra.maestria || regra.maestria===a.id);
    const criterios = criteriosPar(regra);
    const campos = camposRegra(modelo);
    const nomes = condicoesRegra(modelo);
    const extras = new Map();
    const base = {};
    const atual = {};
    // Valores ilustrativos independentes do limite. Mudar a regra não pode mudar a ficha simulada.
    const exemplos = [[6,3],[4,3],[7,0]];
    const linhas = pares.map((par,i)=>{
        const lados = par.map((m,j)=>{
            const valor = entradas[m.id] ?? exemplos[i%exemplos.length][j];
            const comEfeito = criterios[j].atual || regra.condicoes.some(c=>c.atual && c.campo===m.id);
            const efeito = comEfeito ? entradas["efeito:"+m.id] ?? 0 : 0;
            base[m.id] = Number(valor);
            atual[m.id] = base[m.id] + Number(efeito);
            return {id:m.id, nome:m.nome, valor, comEfeito, efeito, atual:atual[m.id], delta:0};
        });
        return {lados, nome:[...new Set(par.map(m=>m.nome))].join(" / ")};
    });
    function incluir(id) {
        if (!id || Object.hasOwn(base,id)) return;
        const numero = !!campos[id] || ["vida%","peso"].includes(id);
        const valor = entradas[id] ?? (numero ? 1 : "");
        base[id] = atual[id] = numero ? Number(valor) : valor;
        extras.set(id,{id,nome:id==="vida%"?"Vida (%)":nomes[id],valor,tipo:numero?"number":"text"});
    }
    const origem = origemDe(modelo,regra.origem);
    if (origem) base[origem.campo] = atual[origem.campo] = origem.valor;
    for (const a of regra.acoes) incluir(a.fonte);
    const condicoes = regra.condicoes.map(c=>{
        if (c.campo==="equipado" || c.campo==="registro") {
            const id = "condicao:"+c.id;
            const nome = c.campo==="equipado" ? (c.item || "Item")+" equipado" : "Registro presente · "+c.valor;
            extras.set(id,{id,nome,tipo:"checkbox",valor:!!entradas[id]});
            return !!entradas[id];
        }
        incluir(c.campo);
        incluir(c.outro);
        return !!c.campo && atende(c,null,c.atual?atual:base);
    });
    const liberado = !condicoes.length || condicoes[regra.ou?"some":"every"](Boolean);
    const compiladas = expandir({modelo,regras:[regra]});
    for (const [i,linha] of linhas.entries()) {
        const regraPar = compiladas[i];
        if (!regraPar) continue;
        const requisitos = regraPar.requisitos.slice(-2);
        linha.lados.forEach((lado,j)=>{
            const c = requisitos[j];
            lado.passou = atende(c,null,c.atual?atual:base);
        });
        linha.passou = liberado && linha.lados.every(l=>l.passou);
        if (linha.passou) for (const acao of regraPar.acoes) {
            const lado = linha.lados.find(l=>l.id===acao.alvo);
            lado.delta += acao.valor * (acao.fonte ? base[acao.fonte] : 1);
        }
    }
    return {linhas, extras:[...extras.values()], liberado, origem};
}
