import { test } from "node:test";
import assert from "node:assert/strict";
import { nova, verificar, calcular, teste, pontuar, visiveis, pendencias } from "./motor.js";
import { instanciarModelo } from "../../services/modelos.js";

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
