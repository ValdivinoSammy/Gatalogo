import { capaValida } from "./capa.js";
import { modeloBase, iniciais, identidade } from "./baseModular.js";
import { nomeMaestrias, validarModelo } from "../../services/modelos.js";

export const categorias = ["Fantasia medieval","Fantasia moderna","Investigação","Terror","Sobrevivência","Ficção científica","Cyberpunk","Pós-apocalíptico","Super-heróis","Mundo mágico","Anime"];
export const padrao = { dado: 20, quantidade: 1, modo: "soma", usar: "bonus", iniciativa: "", ordem: "desc", visibilidade: "completa", combate: false, desempate: "manual" };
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

export function destinosComuns(modelo, par) {
    const [principal, ...extras] = modelo.grupos.myMaster;
    const segunda = extras.find(t => t.id === par);
    return {
        ambos: "Ambas as tabelas",
        principal: "Só " + principal.nome,
        segunda: "Só " + (segunda?.nome || "tabela indisponível"),
    };
}

// A ligação sobrevive à mudança de nome de uma cópia. Tabelas independentes usam o nome.
export function paresComuns(modelo, id) {
    const [principal, ...outras] = modelo.grupos.myMaster;
    const outra = outras.find(t => t.id === id);
    if (!outra) return [];
    return principal.valores.flatMap(a => {
        const b = outra.valores.find(x => (x.origemId || x.id) === (a.origemId || a.id)) ||
            outra.valores.find(x => x.nome.trim().toLowerCase() === a.nome.trim().toLowerCase());
        return b ? [[a, b]] : [];
    });
}

export const operadoresPar = {
    ">":"Maior que", ">=":"Maior ou igual a", "=":"Igual a",
    "<":"Menor que", "<=":"Menor ou igual a", "!=":"Diferente de",
};

export function criteriosPar(r) {
    return r.criteriosPar ?? [0,1].map(()=>({op:">", valor:0, atual:!!r.compararAtual}));
}

export function criteriosValidos(r) {
    const par = criteriosPar(r);
    return Array.isArray(par) && par.length===2 && par.every(c=>
        c && Object.hasOwn(operadoresPar,c.op) && Number.isFinite(c.valor) && typeof c.atual==="boolean");
}

export function pendencias(item) {
    const { modelo, regras } = item;
    const campos = camposRegra(modelo);
    const fontes=condicoesRegra(modelo);
    return regras.filter(r => (r.origem&&!origemDe(modelo,r.origem)) || (r.par && (!criteriosValidos(r) || !paresComuns(modelo,r.par).some(([a])=>!r.maestria || a.id===r.maestria)||!ativo(modelo,"myMaster"))) || !r.nome.trim() || !r.acoes.length ||
        (r.evento!=="passivo" && r.acoes.some(a=>modelo.campos.some(c=>c.id===a.alvo && c.exibir==="calculado"))) ||
        r.condicoes.some(c => c.campo==="equipado" ? !c.item.trim() || !ativo(modelo,"equipamentos") :
            c.campo==="vida%" ? !ativo(modelo,"status") : !fontes[c.campo] || (c.outro&&!campos[c.outro])) ||
        r.acoes.some(a => (r.par ? !Object.hasOwn(destinosComuns(modelo,r.par),a.alvo) : !campos[a.alvo])
            || (a.fonte && !campos[a.fonte])))
        .map(r=>r.nome.trim() || "Regra sem nome");
}

export function verificar(item) {
    if (!item.nome.trim()) return "Escolha um nome.";
    if (item.capa && !capaValida(item.capa)) return "Selecione outra imagem ou remova a capa.";
    for(const c of item.modelo.campos){
        if(c.formato==="entidade" && !pessoais(item.modelo).some(x=>x.id===c.referencia&&x.catalogo?.length)) return "Escolha uma categoria ativa para "+c.nome+".";
        if(!c.catalogo)continue;
        const nomes=c.catalogo.map(o=>o.nome.trim().toLowerCase());
        if(nomes.some(n=>!n||n.includes("|")) || new Set(nomes).size!==nomes.length)return "Confira as opções de "+c.nome+". Use nomes únicos, sem barras verticais.";
    }
    const erro = validarModelo(item.modelo);
    if (erro) return erro;
    if (item.tipo === "modelo") return "";
    const { mecanica: m, modelo } = item;
    if (m.usar !== "dados" && (!Number.isInteger(m.quantidade) || m.quantidade < 1 || m.quantidade > 1000)) return "Escolha de 1 a 1000 dados.";
    if (item.marcos?.some(x=>!x.nome.trim() || x.nivel<1 || !Number.isInteger(x.nivel) || !camposRegra(modelo).nivel || (x.alvo&&!camposRegra(modelo)[x.alvo]) || (x.origem&&!origemDe(modelo,x.origem)))) return "Confira os marcos e ative o campo Nível na ficha.";
    const ids = modelo.grupos.atributos[0].valores.map(a => a.id);
    if (m.modo==="abaixo" && !ativo(modelo,"atributos")) return "Ative os atributos para comparar o resultado com o atributo.";
    if (m.usar==="dados" && !ativo(modelo,"atributos")) return "Ative os atributos ou escolha uma quantidade fixa.";
    const pericias = modelo.grupos.myMaster[0].valores.map(a => a.id);
    if (m.combate && !m.soRodadas && m.iniciativa && !(m.iniciativa==="livre" || (ids.includes(m.iniciativa)&&ativo(modelo,"atributos")) || (pericias.includes(m.iniciativa)&&ativo(modelo,"myMaster")))) return "Revise a iniciativa.";
    if (m.combate && !m.soRodadas) {
        if (m.desempate==="atributo" && (!ativo(modelo,"atributos") || !ids.includes(m.desempatar))) return "Escolha o atributo de desempate.";
        if (m.iniciativa==="livre" && (!Number.isInteger(m.qtd??1) || (m.qtd??1)<1 || m.qtd>1000 || !Number.isInteger(m.mod??0))) return "Confira a quantidade de dados e o modificador de iniciativa.";
    }
    if (pericias.some(id => item.vinculos[id] && !ids.includes(item.vinculos[id]))) return "Revise os vínculos de "+nomeMaestrias(modelo)+".";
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
        const { barras = [], campos = [] } = m.grupos.status[0].regras;
        for (const b of barras) {
            opcoes[b.id] = b.nome;
            opcoes[b.id+"MAX"] = b.nome + " (máximo)";
        }
        for (const c of campos) if (c.tipo === "numero") opcoes[c.id] = c.nome;
    }
    for (const tipo of ["atributos","myMaster"]) if (ativo(m,tipo))
        for (const [i,t] of m.grupos[tipo].entries()) for (const v of t.valores) opcoes[v.id] = i ? t.nome+" · "+v.nome : v.nome;
    for (const c of pessoais(m)) if (c.tipo === "numero") opcoes[c.id] = c.nome;
    return opcoes;
}

export function origemDe(modelo,id){
    for (const c of pessoais(modelo)) {
        const o=c.catalogo?.find(o=>o.id===id);
        if(o)return {campo:c.id,op:"inclui",valor:o.nome};
    }
}

export function condicoesRegra(m){
    return {...camposRegra(m),...Object.fromEntries(pessoais(m).map(c=>[c.id,c.nome])),peso:"Peso carregado",registro:"Habilidade ou registro"};
}

// A prévia e a campanha executam as mesmas ações, já restritas ao par escolhido.
export function expandir(sistema){
    const {modelo}=sistema;
    const marcos=(sistema.marcos||[]).map(m=>({...m,evento:"passivo",
        condicoes:[{campo:"nivel",op:">=",valor:m.nivel}],
        acoes:[{alvo:m.alvo||"marco:"+m.id,valor:m.valor}]}));
    return [...sistema.regras,...marcos].flatMap(r=>{
        const pre=r.origem?origemDe(modelo,r.origem):null;
        if(r.origem&&!pre)return [];
        const regra={...r,requisitos:pre?[pre]:[]};
        if(!r.par)return [regra];
        if (!criteriosValidos(r)) return [];
        const criterios = criteriosPar(r);
        return paresComuns(modelo, r.par).flatMap(([a,b])=>{
            if (r.maestria && r.maestria !== a.id) return [];
            return [{...regra,requisitos:[...regra.requisitos,...[a,b].map((x,i)=>({...criterios[i],campo:x.id}))],
                acoes:r.acoes.flatMap(acao=>{
                    const destinos = acao.alvo==="ambos" ? [a,b] : acao.alvo==="principal" ? [a] : acao.alvo==="segunda" ? [b] : [];
                    return destinos.map(x=>({...acao,alvo:x.id}));
                })}];
        });
    });
}

export function prepararSistema(s){
    return s.tipo==="sistema"?{...s,execucao:expandir(s)}:s;
}

function lerValores(f){
    const {grupos:g}=f;
    const v={...f.respostas,...g.status[0].respostas,...g.status[0].valores};
    for(const t of g.atributos)for(const a of t.valores)v[a.id]=Number(a.valor);
    for(const t of g.myMaster)for(const m of t.valores)v[m.id]=Number(m.bonus);
    v["vida%"]=Number(v.PVMAX)>0?100*Number(v.PV)/Number(v.PVMAX):0;
    v.peso=g.inventario.flatMap(t=>t.valores).reduce((n,i)=>n+Number(i.peso||0)*Number(i.quantidade||0),0);
    return v;
}

export function atende(c,f,v) {
    if(c.campo==="equipado")return f.grupos.inventario.some(t=>t.valores.some(i=>i.equipado&&i.nome===c.item));
    if(c.campo==="registro")return Object.values(f.registros||{}).flat().some(l=>Object.values(l).includes(c.valor));
    if(c.op==="inclui")return String(v[c.campo]??"").split(" | ").includes(String(c.valor));
    if(!Object.hasOwn(v,c.campo)&&c.campo!=="nivel")return false;
    const x=v[c.campo]??0,y=c.outro?Number(v[c.outro])*Number(c.fator??1):c.valor;
    if(c.op==="=")return String(x)===String(y);
    if(c.op==="!=")return String(x)!==String(y);
    return c.op===">"?Number(x)>Number(y):c.op==="<"?Number(x)<Number(y):c.op===">="?Number(x)>=Number(y):Number(x)<=Number(y);
}

export function calcular(sistema,ficha,evento="passivo",aliados=[],somenteBase=false) {
    const valores=lerValores(ficha),final={...valores},efeitos=[];
    const externos = evento === "passivo" ? ficha.efeitosExternos ?? [] : [];
    const fontes=[ficha,...aliados.filter(x=>x!==ficha)];
    const naMesa = !somenteBase && evento==="passivo" && Array.isArray(ficha.efeitosMesa);
    const regras = naMesa ? [] : sistema.modelo ? expandir(sistema) : sistema.regras;
    // A segunda etapa consulta somente efeitos que não dependem do bônus atual.
    for(const origem of fontes){
        let atuais;
        const v=origem===ficha?valores:lerValores(origem);
        for(const r of regras){
            if(r.evento!==evento || (r.destino==="aliados"&&origem===ficha) ||
                (origem!==ficha&&!["aliados","grupo"].includes(r.destino)))continue;
            if (r.requisitos?.some(c=>c.atual) || r.condicoes.some(c=>c.atual)) {
                if (somenteBase) continue;
                atuais ??= calcular(sistema,origem,"passivo",fontes,true).final;
            }
            const confere = c=>atende(c,origem,c.atual?atuais:v);
            if(r.requisitos && !r.requisitos.every(confere))continue;
            if(r.condicoes.length&&!r.condicoes[r.ou?"some":"every"](confere))continue;
            const atingidos = new Set(efeitos.filter(e=>e.id === r.id).map(e=>e.alvo));
            for(const a of r.acoes){
                if (!r.acumular && atingidos.has(a.alvo)) continue;
                if(!Object.hasOwn(valores,a.alvo)&&!a.alvo.startsWith("marco:")&&!sistema.modelo?.campos.some(c=>c.id===a.alvo)
                    && !sistema.modelo?.grupos.status[0].regras.campos?.some(c=>c.id===a.alvo)) continue;
                const valor=a.valor*(a.fonte?Number(v[a.fonte]??0):1);
                efeitos.push({id:r.id,nome:r.nome,alvo:a.alvo,valor});
            }
        }
    }
    for (const e of externos) {
        if (e.aliado && !sistema.regras.find(r => r.id === e.id)?.acumular &&
            efeitos.some(x => x.id === e.id && x.alvo === e.alvo)) continue;
        efeitos.push(e);
    }
    for(const c of sistema.modelo?.campos??[])if(c.exibir==="calculado")valores[c.id]=final[c.id]=0;
    const lista = naMesa ? ficha.efeitosMesa : efeitos;
    const visiveis = lista.filter(e => !e.oculto);
    for(const e of visiveis)final[e.alvo]=Number(final[e.alvo]||0)+Number(e.valor);
    return {efeitos:visiveis,valores,final};
}

const comparacoes = {
    ">":"for maior que", "<":"for menor que", ">=":"for maior ou igual a",
    "<=":"for menor ou igual a", "=":"for igual a", "!=":"for diferente de", inclui:"incluir",
};

// Cada trecho preserva o texto do usuário e indica o que destacar na interface.
export function resumoRegra(r,modelo){
    const destaque=(texto,tom="nome")=>({texto:String(texto),tom});
    const linhas=[];
    function linha(...partes) {
        linhas.push(partes.flat().map(p=>typeof p==="string"?{texto:p}:p));
    }
    const nomes={...condicoesRegra(modelo),"vida%":"a vida"};
    const origem=origemDe(modelo,r.origem);
    const [principal,...extras]=modelo.grupos.myMaster;
    const par=extras.find(x=>x.id===r.par);
    const pericias=new Set();
    for(const t of modelo.grupos.myMaster) for(const m of t.valores){
        pericias.add(m.id);
        nomes[m.id]=m.nome+" de "+t.nome;
    }
    const parEscolhido = r.maestria && paresComuns(modelo,r.par).find(([a])=>a.id===r.maestria);
    const padrao=nomeMaestrias(modelo)==="Maestrias";
    const grupo=r.destino==="aliados"?"Os outros aliados":r.destino==="grupo"?"O grupo inteiro":"O personagem";
    if(origem) linha("Esta regra vale para ",destaque(origem.valor),".");
    if(par){
        linha(destaque(nomeMaestrias(modelo)+" em comum com "+par.nome),".");
        if (r.maestria && !parEscolhido) {
            linha(destaque("Escolha outra opção. O par selecionado não existe mais.", "perda"));
            return linhas;
        }
        if (r.criteriosPar) {
            if (!criteriosValidos(r)) {
                linha(destaque("Preencha os dois limites da comparação.", "perda"));
                return linhas;
            }
            const limites = [principal,par].flatMap((t,i)=>{
                const c=r.criteriosPar[i];
                return [i ? " e o " : "Para cada par, o ",c.atual?destaque("bônus atual","atual"):destaque("bônus de base","base"),
                    " de ",destaque(t.nome)," deve ser ",destaque(operadoresPar[c.op].toLowerCase()+" "+c.valor,"criterio")];
            });
            linha(limites,".");
        } else if(r.compararAtual){
            linha("O ",destaque("bônus atual","atual")," precisa ser ",destaque("maior que zero","criterio"),
                " nas duas tabelas. Equipamentos e efeitos temporários também contam.");
        } else {
            linha("Só contam "+(padrao?"as maestrias em que ":"os casos em que "),
                principal.nome+" e "+par.nome+" são ",destaque("treinados","treino"),".");
        }
        if(["aliados","grupo"].includes(r.destino))linha(destaque(grupo),r.destino==="grupo"?" recebe o efeito.":" recebem o efeito.");
    }
    const condicoes=[];
    for (const c of r.condicoes) {
        if(condicoes.length) condicoes.push(" ",destaque(r.ou?"ou":"e")," ");
        if(c.campo==="equipado") {
            condicoes.push(destaque(c.item||"o item")," estiver equipado");
        } else if(c.campo==="registro") {
            condicoes.push("a ficha incluir ",destaque(c.valor||"o registro"));
        } else {
            const valor=c.outro ? ((c.fator??1)===1?"":c.fator+" vezes ")+(nomes[c.outro]||"outro campo")
                : c.valor===""?"…":String(c.valor)+(c.campo==="vida%"?"%":"");
            if(pericias.has(c.campo))condicoes.push("o ",c.atual?destaque("bônus atual","atual"):destaque("bônus de base","base")," de ");
            condicoes.push(destaque(nomes[c.campo]||"o campo")," ",
                destaque((comparacoes[c.op]||"for")+" "+valor,"criterio"));
        }
    }
    if(condicoes.length) {
        if (par) linha(destaque(r.condicoes.length>1?"Condições gerais":"Condição geral")," — a regra só vale para os pares aprovados se ",condicoes,".");
        else linha("Se ",condicoes,", a regra se aplica.");
    }
    if(!r.acoes.length)linha("Adicione uma ação para definir o efeito.");
    for(const a of r.acoes){
        const valor=destaque((a.valor>0?"+":"")+a.valor,a.valor>0?"ganho":a.valor<0?"perda":"nome");
        const fator=a.fonte?[" por ponto de ",destaque(nomes[a.fonte]||"campo indisponível")]:[];
        if(!par){
            linha(destaque(grupo),r.destino==="aliados"?" recebem ":" recebe ",valor,fator,
                " em ",destaque(nomes[a.alvo]||"campo indisponível"),".");
        } else {
            const ambos=a.alvo==="ambos";
            const quem=ambos?principal.nome+" e "+par.nome:"Somente "+(a.alvo==="principal"?principal.nome:par.nome);
            linha(destaque(quem),ambos?" recebem ":" recebe ",valor,fator,
                parEscolhido ? [" apenas em ",destaque([...new Set(parEscolhido.map(x=>x.nome))].join(" / ")),"."] :
                    padrao?" em cada maestria em comum.":" em cada entrada em comum.");
        }
    }
    return linhas;
}

export function explicar(r,modelo){
    return resumoRegra(r,modelo).map(linha=>linha.map(t=>t.texto).join("")).join(" ");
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
