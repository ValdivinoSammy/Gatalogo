import { simularPares } from "../src/componentes/Sistema/simularPares.js";
import { novaTabela } from "../src/services/tabelasFicha.js";
import { valoresDaFicha } from "../src/componentes/Sistema/valoresFicha.js";
import { filtrarMaestrias } from "../src/services/fichaBase.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { prepararSistema, nova, explicar, resumoRegra, verificar, calcular, teste, pontuar, visiveis, pendencias } from "../src/componentes/Sistema/motor.js";
import { instanciarModelo, nomeMaestrias, validarModelo } from "../src/services/modelos.js";

test("Módulo oculto mantém sua configuração, cópias não se alteram", () => {
    const s = nova("sistema");
    s.nome = "Teste";
    assert.equal(verificar(s), "");
    const a = instanciarModelo(s.modelo);
    const b = instanciarModelo(s.modelo);
    a.grupos.atributos[0].valores[0].valor = 5;
    assert.equal(b.grupos.atributos[0].valores[0].valor, 0);
    assert.equal(visiveis(s.modelo).length, 2);
    s.modelo.ativos = [];
    assert.equal(visiveis(s.modelo).length, 0);
    assert.ok(s.modelo.abas.length > 2);
});

test("Percepção usa Perspicácia e soma bônus ao maior dado", () => {
    const s = nova("sistema");
    const f = instanciarModelo(s.modelo);
    const a = f.grupos.atributos[0].valores.find(x=>x.nome==="Perspicácia");
    const p = f.grupos.myMaster[0].valores.find(x=>x.nome==="Percepção");
    s.mecanica.usar = "dados";
    s.mecanica.modo = "maior";
    s.vinculos[p.id] = a.id;
    a.valor = 3;
    p.bonus = 5;
    const t = teste(s,f,p.id);
    assert.deepEqual(t.dados,[20,20,20]);
    assert.equal(pontuar({...t,valores:[8,16,12]},s.mecanica,t.pontos),21);
    assert.equal(pontuar({valores:[2,4,6],bonus:1},{modo:"sucessos",limiar:4}),3);
    assert.equal(pontuar({valores:[6],bonus:0},{modo:"abaixo"},7),1);
    a.valor = 0;
    assert.throws(()=>teste(s,f,p.id));
});

test("Efeitos passivos não acumulam nem sobrescrevem a base", () => {
    const s = nova("sistema");
    const f = instanciarModelo(s.modelo);
    const a = f.grupos.atributos[0].valores[0];
    a.valor=2;
    s.regras=[{evento:"passivo",nome:"Fúria",condicoes:[
        {campo:"vida%",op:"<=",valor:30},{campo:"equipado",item:"Arco"}
    ],acoes:[{alvo:a.id,valor:3}]}];
    f.grupos.status[0].valores.PV = 2;
    assert.equal(calcular(s,f).final[a.id],2);
    f.grupos.inventario[0].valores.push({nome:"Arco",equipado:true});
    assert.equal(calcular(s,f).final[a.id],5);
    assert.equal(calcular(s,f).final[a.id],5);
    f.grupos.status[0].valores.PV = 12;
    assert.equal(calcular(s,f).final[a.id],2);
});

test("Trocar de ficha sinaliza regras sem destino sem apagar o trabalho", () => {
    const s = nova("sistema");
    const alvo = s.modelo.grupos.atributos[0].valores[0].id;
    s.regras=[{nome:"Bônus",evento:"passivo",condicoes:[],acoes:[{alvo,valor:1}]}];
    assert.deepEqual(pendencias(s),[]);
    s.modelo=nova("modelo").modelo;
    assert.deepEqual(pendencias(s),["Bônus"]);
    assert.equal(s.regras[0].acoes[0].alvo,alvo);
});

test("Escolhas pessoais respeitam o mestre e os módulos ativos", () => {
    const s = nova("sistema");
    const f = instanciarModelo(s.modelo);
    const [a, b] = f.grupos.atributos[0].valores;
    const { id } = f.grupos.myMaster[0].valores[0];
    a.valor = 2;
    b.valor = 5;
    f.vinculos = { [id]: b.id };
    assert.equal(teste(s, f, id).pontos, 5);
    s.vinculos[id] = a.id;
    assert.equal(teste(s, f, id, b.id).pontos, 2);
    s.modelo.ativos = s.modelo.ativos.filter(x => x !== "atributos");
    assert.equal(teste(s, f, id).pontos, 0);
});

test("Quantidade oculta não bloqueia a publicação e comparação exige atributo ativo", () => {
    const s = nova("sistema");
    s.nome = "Teste";
    s.mecanica.quantidade = 0;
    assert.match(verificar(s), /1000/);
    s.mecanica.usar = "dados";
    assert.equal(verificar(s), "");
    s.mecanica.usar = "nenhum";
    s.mecanica.quantidade = 1;
    s.mecanica.modo = "abaixo";
    s.modelo.ativos = s.modelo.ativos.filter(x => x !== "atributos");
    assert.match(verificar(s), /Ative os atributos/);
});

test("O nome da aba preserva o padrão e não pode coincidir com outra aba", () => {
    const { modelo } = nova("sistema");
    assert.equal(nomeMaestrias(modelo), "Maestrias");
    modelo.nomeMaestrias = " Perícias ";
    assert.equal(nomeMaestrias(modelo), "Perícias");
    assert.equal(validarModelo(modelo), "");
    modelo.nomeMaestrias = "status";
    assert.ok(validarModelo(modelo));
});

test("Treino compartilhado só soma nas duas maestrias com bônus", () => {
    const s = nova("sistema");
    const [a] = s.modelo.grupos.myMaster[0].valores;
    const b = { ...a, id:"copia", origemId:a.id, nome:"Outro nome" };
    s.modelo.grupos.myMaster.push({id:"pet",nome:"Invocação",valores:[b]});
    s.regras = [{id:"par",evento:"passivo",par:"pet",condicoes:[],acoes:[{alvo:"ambos",valor:2}]}];
    const f = instanciarModelo(s.modelo);
    f.grupos.myMaster[0].valores[0].bonus = 1;
    assert.equal(calcular(s,f).efeitos.length,0);
    f.grupos.myMaster[1].valores[0].bonus = 3;
    const {final} = calcular(s,f);
    assert.equal(final[a.id],3);
    assert.equal(final[b.id],5);
});

test("Bônus fixo por tabela exige treino nas duas, mesmo com um só destino", () => {
    const s = nova("sistema");
    const [principal] = s.modelo.grupos.myMaster;
    const [a] = principal.valores;
    const b = {...a, id:"copia", origemId:a.id};
    s.modelo.grupos.myMaster.push({id:"pet", nome:"Rex", valores:[b]});
    const acao = {alvo:"ambos",valor:3};
    s.regras = [{id:"par",nome:"Dupla",evento:"passivo",par:"pet",condicoes:[],acoes:[acao]}];
    const f = instanciarModelo(s.modelo);
    const forca = f.grupos.atributos[0].valores[0];
    forca.valor = 4;
    const resultados = () => {
        const {final} = calcular(s,f);
        return [final[a.id],final[b.id]];
    };
    for(const [destino,esperado] of [["ambos",[4,6]],["principal",[4,3]],["segunda",[1,6]]]){
        acao.alvo = destino;
        assert.deepEqual(pendencias(s),[]);
        f.grupos.myMaster[0].valores[0].bonus = 1;
        f.grupos.myMaster[1].valores[0].bonus = 3;
        assert.deepEqual(resultados(),esperado);
        f.grupos.myMaster[0].valores[0].bonus = 0;
        assert.deepEqual(resultados(),[0,3]);
    }
    f.grupos.myMaster[0].valores[0].bonus = 1;
    acao.fonte = forca.id;
    assert.deepEqual(resultados(),[1,15]);
    acao.fonte = "";
    assert.deepEqual(resultados(),[1,6]);
});

test("O item dá bônus atual sem conceder treino e a regra não ativa a si própria", () => {
    const s = nova("sistema");
    const [a] = s.modelo.grupos.myMaster[0].valores;
    const b = {...a,id:"rex",origemId:a.id};
    s.modelo.grupos.myMaster.push({id:"pet",nome:"Rex",valores:[b]});
    const dupla = {id:"dupla",evento:"passivo",par:"pet",condicoes:[],acoes:[{alvo:"ambos",valor:3}]};
    const item = {id:"anel",evento:"passivo",condicoes:[{campo:"equipado",item:"Anel"}],acoes:[{alvo:a.id,valor:2}]};
    s.regras = [dupla,item];
    const f = instanciarModelo(s.modelo);
    f.grupos.myMaster[1].valores[0].bonus = 1;
    f.grupos.inventario[0].valores.push({nome:"Anel",equipado:true});
    assert.equal(calcular(s,f).final[a.id],2);
    dupla.compararAtual = true;
    assert.equal(calcular(s,f).final[a.id],5);
    dupla.condicoes = [{campo:a.id,op:">",valor:0},{campo:b.id,op:"<=",valor:4}];
    assert.equal(calcular(s,f).final[a.id],2);
    dupla.condicoes[0].atual = true;
    assert.equal(calcular(s,f).final[a.id],5);
    assert.match(explicar(dupla,s.modelo), /for maior que 0 e .*for menor ou igual a 4/);
    assert.doesNotMatch(explicar(dupla,s.modelo),/[<>]/);
    f.grupos.inventario[0].valores[0].equipado = false;
    assert.equal(calcular(s,f).final[a.id],0);
});

test("O resumo distingue condição, destinatário, bônus e penalidade", () => {
    const {modelo} = nova("sistema");
    const regra = {
        destino:"aliados",
        condicoes:[{campo:"vida%",op:"<=",valor:30}],
        acoes:[{alvo:"PV",valor:3},{alvo:"PVMAX",valor:-1}]
    };
    const trechos = resumoRegra(regra,modelo).flat();
    const destaque = tom => trechos.filter(t=>t.tom===tom).map(t=>t.texto);
    assert.deepEqual(destaque("criterio"),["for menor ou igual a 30%"]);
    assert.ok(destaque("nome").includes("Os outros aliados"));
    assert.deepEqual(destaque("ganho"),["+3"]);
    assert.deepEqual(destaque("perda"),["-1"]);
});

test("Aura de aliados respeita acúmulo e o bônus de nível é pessoal", () => {
    const s = nova("sistema");
    const f = instanciarModelo(s.modelo);
    const alvo = f.grupos.atributos[0].valores[0].id;
    s.regras = [{id:"aura",evento:"passivo",destino:"aliados",condicoes:[],acoes:[{alvo,valor:3}]}];
    s.marcos = [{id:"marco",nivel:2,alvo,valor:1}];
    f.respostas = {nivel:2};
    const grupo = [structuredClone(f),structuredClone(f)];
    assert.equal(calcular(s,f).final[alvo],1);
    assert.equal(calcular(s,f,"passivo",grupo).final[alvo],4);
    s.regras[0].acumular = true;
    assert.equal(calcular(s,f,"passivo",grupo).final[alvo],7);
});

test("Percepção em comum limita o efeito, preserva as bases e exige um par válido", () => {
    const s = nova("sistema");
    const [principal] = s.modelo.grupos.myMaster;
    const dupla = {...principal, id:"echol", nome:"Echol",
        valores:principal.valores.map(m=>({...m, id:crypto.randomUUID(), origemId:m.id}))};
    s.modelo.grupos.myMaster.push(dupla);
    s.modelo.nomeMaestrias = "Perícias";
    const f = instanciarModelo(s.modelo);
    const [a,b] = f.grupos.myMaster.map(t=>t.valores.find(m=>m.nome==="Percepção"));
    const [x,y] = f.grupos.myMaster.map(t=>t.valores[0]);
    a.bonus=2; b.bonus=3; x.bonus=y.bonus=1;
    const r={id:"um",nome:"Dupla",evento:"passivo",par:"echol",maestria:a.id,
        condicoes:[],acoes:[{alvo:"ambos",valor:3}]};
    s.regras=[r];
    const resultados=()=>[a,b,x,y].map(m=>calcular(s,f).final[m.id]);
    assert.deepEqual(resultados(),[5,6,1,1]);
    assert.equal(teste(s,f,a.id).bonus,5);
    assert.deepEqual([a.bonus,b.bonus],[2,3]);
    assert.equal(prepararSistema(s).execucao.length,1);
    assert.match(explicar(r,s.modelo),/Perícias em comum.*apenas em Percepção/);
    r.acoes[0].alvo="segunda";
    assert.deepEqual(resultados(),[2,6,1,1]);
    r.maestria="";
    assert.deepEqual(resultados(),[2,6,1,4]);
    r.maestria="removida";
    assert.deepEqual(pendencias(s),["Dupla"]);
    assert.equal(prepararSistema(s).execucao.length,0);
});

test("Efeitos visíveis, base zero e modificadores que se anulam", () => {
    const s = nova("sistema"), f = instanciarModelo(s.modelo);
    const alvo = f.grupos.myMaster[0].valores[0].id;
    f.grupos.status[0].respostas={def:"10"};
    f.efeitosMesa=[{alvo,valor:3},{alvo,valor:-3},{alvo,valor:45,oculto:true},
        {alvo:"def",valor:4},{alvo:"PVMAX",valor:5}];
    const {valores,final,efeitos}=calcular(s,f);
    assert.equal(final[alvo],0);
    assert.equal(efeitos.length,4);
    assert.equal(final.def,14);
    assert.equal(final.PVMAX,valores.PVMAX+5);
    assert.equal(valores.def,"10");
});

test("O resumo e o filtro mostram efeitos temporários sem conceder treino", () => {
    const s = nova("sistema");
    s.modelo.nomeMaestrias = "Talentos";
    const f = instanciarModelo(s.modelo);
    const tabela = f.grupos.myMaster[0];
    const [m] = tabela.valores;
    s.regras=[{ id:"amuleto", nome:"Amuleto", evento:"passivo",
        condicoes:[{campo:"equipado",item:"Amuleto"}],
        acoes:[{alvo:m.id,valor:3}] }];
    const item={nome:"Amuleto",equipado:true};
    f.grupos.inventario[0].valores.push(item);
    const resumo=()=>{
        const resultado = calcular(s,f);
        const ativos = new Set(resultado.efeitos.map(e=>e.alvo));
        const campos = valoresDaFicha(s.modelo,f,resultado);
        return {info:campos.get(m.id),lista:filtrarMaestrias(tabela.valores,"",true,ativos)};
    };
    const {info,lista}=resumo();
    assert.equal(info.grupo,"Talentos · "+tabela.nome);
    assert.equal(info.base,0);
    assert.equal(info.atual,3);
    assert.equal(info.efeitos[0].nome,"Amuleto");
    assert.deepEqual(lista,[m]);
    item.equipado=false;
    assert.deepEqual(resumo().lista,[]);
    f.efeitosMesa=[{alvo:m.id,valor:-1,mesa:true}];
    assert.deepEqual(resumo().lista,[m]);
    assert.equal(resumo().info.atual,-1);
});

test("Os dois limites são independentes. Só as condições gerais bloqueiam todos os pares", () => {
    const s=nova("sistema");
    const [t]=s.modelo.grupos.myMaster;
    t.valores=t.valores.slice(0,3);
    const eco=novaTabela("myMaster","Echol",t);
    s.modelo.grupos.myMaster.push(eco);
    const r={id:"dupla",nome:"Afinidade",evento:"passivo",par:eco.id,condicoes:[],
        criteriosPar:[{op:">",valor:5,atual:false},{op:">",valor:2,atual:false}],
        acoes:[{alvo:"ambos",valor:3}]};
    s.regras=[r];
    const f=instanciarModelo(s.modelo);
    const [a,b]=f.grupos.myMaster.map(t=>t.valores);
    const valores={};
    function ajustar(m,n) { m.bonus=n; valores[m.id]=n; }
    [6,4,7].forEach((n,i)=>ajustar(a[i],n));
    [3,3,0].forEach((n,i)=>ajustar(b[i],n));
    const previa=()=>simularPares(s.modelo,r,valores);
    function conferir(esperado){
        const {final}=calcular(s,f);
        assert.deepEqual(previa().linhas.map(l=>l.lados.map(x=>x.atual+x.delta)),esperado);
        assert.deepEqual(a.map((m,i)=>[final[m.id],final[b[i].id]]),esperado);
    }
    conferir([[9,6],[4,3],[7,0]]);
    assert.match(explicar(r,s.modelo),/maior que 5.*maior que 2/);
    r.condicoes=[{campo:b[2].id,op:">",valor:0}];
    assert.equal(previa().liberado,false);
    conferir([[6,3],[4,3],[7,0]]);
    r.ou=true;
    r.condicoes.push({campo:a[0].id,op:">",valor:0});
    conferir([[9,6],[4,3],[7,0]]);
    r.criteriosPar[0].op=">=";
    ajustar(a[1],5);
    conferir([[9,6],[8,6],[7,0]]);
    r.criteriosPar[0].valor="";
    assert.deepEqual(pendencias(s),["Afinidade"]);
    assert.equal(prepararSistema(s).execucao.length,0);
});

test("O critério personalizado respeita o alcance, a base, a fonte e os efeitos anteriores", () => {
    const s=nova("sistema");
    const [t]=s.modelo.grupos.myMaster;
    const eco=novaTabela("myMaster","Echol",t);
    s.modelo.grupos.myMaster.push(eco);
    const f=instanciarModelo(s.modelo);
    const [a,b]=f.grupos.myMaster.map(t=>t.valores[0]);
    a.bonus=1; b.bonus=3;
    const fonte=f.grupos.atributos[0].valores[0];
    fonte.valor=2;
    const r={id:"dupla",nome:"Vínculo",evento:"passivo",par:eco.id,maestria:a.id,condicoes:[],
        criteriosPar:[{op:">",valor:5,atual:true},{op:"=",valor:3,atual:false}],
        acoes:[{alvo:"segunda",valor:-1,fonte:fonte.id}]};
    s.regras=[r,{id:"a",evento:"passivo",condicoes:[],acoes:[{alvo:a.id,valor:5},{alvo:b.id,valor:2}]}];
    const antes=JSON.stringify(s);
    const sim=simularPares(s.modelo,r,{[a.id]:1,[b.id]:3,["efeito:"+a.id]:5,[fonte.id]:2});
    assert.equal(JSON.stringify(s),antes);
    assert.equal(sim.linhas.length,1);
    assert.deepEqual(sim.linhas[0].lados.map(l=>l.delta),[0,-2]);
    assert.equal(calcular(s,f).final[b.id],3);
    r.criteriosPar[1].atual=true;
    assert.equal(calcular(s,f).final[b.id],5);
});
