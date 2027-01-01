import { novaTabela } from "../src/services/tabelasFicha.js";
import { test } from "node:test";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import assert from "node:assert/strict";
import { nova, prepararSistema } from "../src/componentes/Sistema/motor.js";
import { instanciarModelo } from "../src/services/modelos.js";

test("Mesa com mestre e dois jogadores, da criação às permissões e aos turnos", async (t) => {
    const db = new PGlite();
    t.after(() => db.close());
    // O ambiente simula apenas as interfaces de Auth e Storage usadas pelas migrações.
    const run = (s) => db.exec(s),
        q = async (s) => (await db.query(s)).rows;
    await run(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text, deleted_at timestamptz,email_confirmed_at timestamptz default now());
create schema storage;create function auth.uid() returns uuid language sql as $$select current_setting('app.uid',true)::uuid$$;
grant usage on schema auth,storage to authenticated;create table storage.buckets(id text,name text,public boolean,allowed_mime_types text[]);
create table storage.objects(bucket_id text,name text);alter table storage.objects enable row level security;grant all on storage.objects to authenticated;create publication supabase_realtime;`);
    for (const f of fs.readdirSync("supabase/migrations").sort())
        await run(fs.readFileSync("supabase/migrations/" + f, "utf8"));
    const [m, a, b] = Array.from({ length: 3 }, () => crypto.randomUUID()),
        login = (id) => run("set app.uid='" + id + "'");
    await run(
        `insert into auth.users(id) values ('${a}'),('${b}'),('${m}');update auth.users set email=id::text||'@example.test';update perfis set usuario=case id when '${a}' then 'lua_5' when '${m}' then 'mestre' else 'amigo' end;set role authenticated`,
    );
    await login(m);
    const item = nova("sistema");
    item.nome = "Mundo";
    item.permissoes = { ativar: true, habilidades: true, aprovar: true };
    Object.assign(
        item.modelo.campos.find((c) => c.id === "classe"),
        {
            catalogo: [
                { nome: "Bardo", id: "b" },
                { nome: "Mago", id: "m" },
            ],
            troca: "aprovar",
        },
    );
    const at = item.modelo.grupos.atributos[0].valores[0].id;
    const invocacao = novaTabela("myMaster", "Invocação", item.modelo.grupos.myMaster[0]);
    invocacao.oculta = false;
    item.modelo.grupos.myMaster.push(invocacao);
    const percepcao = item.modelo.grupos.myMaster[0].valores.find(x=>x.nome==="Percepção");
    const eco = invocacao.valores.find(x=>x.nome==="Percepção");
    const temporaria = item.modelo.grupos.myMaster[0].valores[2].id;
    const parceira = invocacao.valores[2].id;
    item.regras = [
        {
            id:"atual", nome:"Afinidade", evento:"passivo", par:invocacao.id,
            criteriosPar:[{op:">",valor:1,atual:true},{op:"=",valor:1,atual:false}],
            condicoes:[{campo:temporaria, op:">", valor:0, atual:true}],
            acoes:[{alvo:"segunda",valor:3}],
        },
        {
            id: "treino",
            nome: "Treino compartilhado",
            evento: "passivo",
            origem: "b",
            par: invocacao.id, maestria: item.modelo.grupos.myMaster[0].valores[1].id,
            condicoes: [],
            acoes: [{ alvo: "ambos", valor: 2 }],
        },
        {
            id: "dot",
            nome: "sangrar",
            evento: "rodada",
            condicoes: [{ campo: "vida%", op: "<=", valor: 100 }],
            acoes: [{ alvo: "PV", valor: -2 }],
        },
        {
            id: "aura",
            nome: "aura",
            destino: "aliados",
            evento: "passivo",
            condicoes: [],
            acoes: [{ alvo: at, valor: 2 }],
        },
    ];
    item.regras.push({ id:"eco", nome:"Sentidos", evento:"passivo", par:invocacao.id, maestria:percepcao.id,
        condicoes:[], acoes:[{alvo:"ambos",valor:3}] });
    item.regras.push({id:"limites",nome:"Critérios por par",evento:"passivo",par:invocacao.id,
        criteriosPar:[{op:">",valor:5,atual:false},{op:">",valor:2,atual:false}],
        condicoes:[],acoes:[{alvo:"ambos",valor:3}]});
    item.visibilidade = "publico";
    item.mecanica.combate = true;
    item.mecanica.finalizar = true;
    item.mecanica.iniciativa = item.modelo.grupos.myMaster[0].valores[0].id;

    const rpc = async (s, args = []) => (await db.query("select " + s + " as r", args)).rows[0].r;
    const estudio = (op, d = {}) => rpc("estudio($1,$2)", [op, JSON.stringify(d)]);
    await estudio("aceitar");
    await estudio("salvar", prepararSistema(item));
    const [resumo] = await rpc("catalogo_estudio()");
    assert.equal(resumo.modelo, undefined);
    assert.equal(resumo.nome, item.nome);
    assert.ok((await rpc("catalogo_estudio(true)"))[0].modelo);
    await run(`update perfis set foto='${m}/avatar' where id='${m}'`);
    await login(a);
    assert.equal(await rpc("avatar_autor($1)",[m+"/avatar"]),false);
    assert.equal(await rpc("catalogo_estudio()"),null);
    await estudio("aceitar");
    assert.deepEqual(await rpc("catalogo_estudio(true)"),[]);
    assert.equal(await rpc("avatar_autor($1)",[m+"/avatar"]),true);
    assert.equal(await rpc("avatar_autor($1)",[m+"/item"]),false);
    await estudio("curtir",{id:item.id,codigo:resumo.codigo,marcar:true});
    assert.equal((await rpc("catalogo_estudio()"))[0].curtidas,1);
    const denunciar = imagens => rpc("denunciar_criacao($1,$2,'Abuso','relato',$3)",[item.id,resumo.codigo,JSON.stringify(imagens)]);
    await assert.rejects(denunciar(["data:image/svg+xml;base64,AAAA"]));
    const provas = ["data:image/webp;base64,AAAA"];
    await denunciar(provas);
    assert.equal(await rpc("moderar_estudio()"),null);
    await run(`reset role;insert into moderadores_estudio values ('${b}');set role authenticated`);
    await login(b);
    const [pendente] = await rpc("moderar_estudio()");
    const anexos = () => rpc("provas_denuncia($1)",[pendente.id]);
    assert.deepEqual(await anexos(),provas);
    await login(m);
    assert.equal(await anexos(),null);
    await assert.rejects(denunciar(provas));
    const sala = await rpc("campanha_sistema('Aventura','',$1)", [item.id]);
    await rpc("convidar_amigo($1,'@lua_5')",[sala.id]);
    await login(a);
    const [convite] = await q("select * from meus_convites()");
    assert.equal(convite.campanha,"Aventura");
    assert.deepEqual(await rpc("pedidos_mesa()"),[]);
    await rpc("responder_convite($1,false)",[convite.id]);
    assert.deepEqual(await q("select * from meus_convites()"),[]);
    const ficha = instanciarModelo(item.modelo);
    ficha.grupos.myMaster[0].valores.find(x=>x.id===percepcao.id).bonus = 2;
    ficha.grupos.myMaster[1].valores.find(x=>x.id===eco.id).bonus = 3;
    ficha.grupos.myMaster[0].valores[1].bonus = 1;
    ficha.grupos.myMaster[1].valores[1].bonus = 2;
    ficha.grupos.myMaster[1].valores[2].bonus = 1;
    for (const [i,tabela] of ficha.grupos.myMaster.entries()) {
        tabela.valores[3].bonus=[6,3][i];
        tabela.valores[4].bonus=[5,3][i];
        tabela.valores[5].bonus=[7,2][i];
    }
    ficha.respostas.classe = "Bardo";
    ficha.grupos.status[0].respostas={def:"10"};
    ficha.personagem.nome="Lira";
    const player = async (user) => {
        await login(user);
        await rpc("entrar_sala($1)", [sala.convite]);
        return rpc("salvar_personagem($1,null,null,$2,null)", [sala.id, JSON.stringify(ficha)]);
    };
    const id = await player(a),
        id2 = await player(b);
    const mesa = async () => q("select * from fichas_da_sala('" + sala.id + "')");
    const fichaMesa = async () => (await mesa()).find((f) => f.id === id).dados;
    const ler = () => rpc("modelo_da_sala($1)", [sala.id]);
    const cmd = async (c, f = null, v = null) =>
        rpc("controlar_combate($1,$2,$3,$4,$5)", [
            sala.id,
            c,
            f,
            (await ler()).combate.revisao,
            c === "rolar" ? at : v ? JSON.stringify(v) : null,
        ]);
    await login(a);
    assert.equal((await fichaMesa()).efeitosMesa[0].valor, 2);
    await cmd("rolar", id);
    await assert.rejects(cmd("rolar", id));
    await assert.rejects(cmd("iniciar"));
    await login(m);
    await cmd("iniciar");
    await cmd("adicionar", null, { nome: "Goblin", copias: 2, pos: 0, oculto: true });
    assert.equal((await ler()).combate.atual, id);
    await cmd("mover", id, { pos: 1 });
    assert.equal((await ler()).combate.turno, 2);
    await login(a);
    assert.equal((await ler()).combate.lista.length, 1);
    await cmd("avancar");
    await login(m);
    await cmd("avancar");
    assert.equal((await ler()).combate.rodada, 2);
    assert.equal((await fichaMesa()).status.PV, 8);
    await cmd("voltar");
    assert.equal((await fichaMesa()).status.PV, 10);
    await cmd("encerrar");
    await cmd("limpar");
    assert.equal((await ler()).combate.lista.length, 0);
    const npc = await rpc("salvar_personagem($1,null,null,$2,null)", [sala.id, JSON.stringify(ficha)]);
    assert.ok((await mesa()).find((f) => f.id === npc));
    const acao = (c, v) => rpc("acao_mesa($1,$2,$3,$4)", [sala.id, c, id, JSON.stringify(v)]);
    await acao("efeito", { nome: "teste", alvo: at, valor: 2, vis: "secreta", rodadas: 3 });
    await login(a);
    const visiveis = (await fichaMesa()).efeitosMesa;
    assert.equal(visiveis.length, 7);
    const limites = visiveis.filter(e=>e.id==="limites");
    assert.deepEqual(limites.map(e=>e.alvo).sort(),ficha.grupos.myMaster.map(t=>t.valores[3].id).sort());
    assert.ok(limites.every(e=>e.valor===3));
    assert.ok(!visiveis.some(x=>x.nome==="teste"));
    assert.deepEqual(visiveis.filter(x=>x.id==="eco").map(x=>x.alvo).sort(),[percepcao.id,eco.id].sort());
    const testar = (fid, p) => rpc("testar_maestria($1,$2,$3,$4)", [sala.id, fid, p, at]);
    const per = item.modelo.grupos.myMaster[0].valores[1].id;
    await assert.rejects(testar(id2, per));
    await assert.rejects(testar(id, item.mecanica.iniciativa));
    assert.equal((await testar(id, per)).bonus, 7);
    // Atributo com aura de +2 e modificador secreto +2.
    assert.equal((await testar(id, percepcao.id)).bonus, 5+4);
    assert.equal((await testar(id, eco.id)).bonus, 6+4);
    await assert.rejects(acao("efeito", { nome: "teste", alvo: at, valor: 2, vis: "secreta", rodadas: 3 }));
    await login(m);
    await acao("efeito", { nome:"Escudo", alvo:"def", valor:4, vis:"parcial", rodadas:1, campo:"def", op:">=", limiar:10 });
    assert.ok((await fichaMesa()).efeitosMesa.some(e=>e.nome==="Escudo"));
    await acao("efeito", { nome:"Anel", alvo:temporaria, valor:2, vis:"publica", rodadas:1 });
    await login(a);
    const parcial = (await fichaMesa()).efeitosMesa.find(e=>e.alvo==="def");
    assert.equal(parcial.nome,"Modificador");
    assert.equal(parcial.valor,4);
    const ativos = (await fichaMesa()).efeitosMesa.filter(e=>e.alvo===parceira);
    assert.deepEqual(ativos.map(e=>e.valor), [3]);
    await login(m);
    const anel = (await ler()).efeitos.find(e=>e.nome==="Anel");
    await acao("retirar",{id:anel.id});
    await login(a);
    assert.equal((await fichaMesa()).efeitosMesa.some(e=>e.alvo===parceira),false);
    ficha.respostas.classe = "Mago";
    await rpc("salvar_personagem($1,$2,$3,$4,null)", [
        sala.id,
        id,
        (await fichaMesa()).versao,
        JSON.stringify(ficha),
    ]);
    assert.equal((await fichaMesa()).respostas.classe, "Bardo");
    await acao("criar", {
        tipo: "habilidades",
        modulo: "habilidades",
        nome: "Dardo",
        valor: 2,
        dado: 8,
        qtd: 2,
        bonus: 1,
        custo: 3,
        recurso: "PV",
        recarga: 0,
        limite: 1,
    });
    await login(m);
    const pedidos = await rpc("pedidos_mesa()");
    assert.equal(pedidos.length, 2);
    for (const pedido of pedidos) await acao("aprovar", { id: pedido.id });
    await login(a);
    assert.equal((await fichaMesa()).respostas.classe, "Mago");
    assert.equal((await testar(id, per)).bonus, 5);
    const ac = { id: pedidos.find((p) => p.nome === "Dardo").id };
    assert.equal((await acao("usar", ac)).valores.length, 2);
    await assert.rejects(acao("usar", ac));
    await acao("criar", {
        substituir: ac.id,
        tipo: "habilidades",
        modulo: "habilidades",
        nome: "Dardo II",
        dado: 8,
        qtd: 2,
        bonus: 2,
        custo: 3,
        recurso: "PV",
        recarga: 0,
        limite: 1,
    });
    await login(m);
    const [pedido]=await rpc("pedidos_mesa()");
    assert.equal(pedido.id, ac.id);
    assert.equal(pedido.ficha,"Lira");
    assert.equal(pedido.campanha,"Aventura");
    await login(b);
    assert.deepEqual(await rpc("pedidos_mesa()"),[]);
    await login(m);
    await acao("aprovar", ac);
    await login(a);
    await assert.rejects(acao("usar", ac));
    await login(m);
    await acao("efeito", {
        evento: "rodada",
        nome: "Veneno",
        alvo: "PV",
        valor: -1,
        vis: "parcial",
        rodadas: 1,
        campo: "vida%",
        op: "<=",
        limiar: 100,
    });
    await cmd("adicionar", id, { pos: 0, valor: 10, copias: 1 });
    await cmd("adicionar", id2, { pos: 1, valor: 8, copias: 1 });
    const vida = (await fichaMesa()).status.PV;
    await cmd("iniciar");
    assert.equal((await fichaMesa()).status.PV, vida - 3);
    await cmd("adiar", id);
    assert.equal((await ler()).combate.atual, id2);
    await cmd("avancar");
    assert.equal((await ler()).combate.atual, id);
    await cmd("avancar");
    assert.equal((await fichaMesa()).status.PV, Math.max(0, vida - 5));
});
