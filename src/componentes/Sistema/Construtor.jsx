import Capa from "./Capa.jsx";
import Ajuda from "./Ajuda.jsx";
import { useState } from "react";
import Icone from "../Icone.jsx";
import { useDeslize } from "../movimento.js";
import { tipos } from "../Campanha/Dados/rolagens.js";
import EditorModelo from "./EditorModelo.jsx";
import { ativo, categorias, camposRegra, metodos, verificar, pendencias } from "./motor.js";


const etapas = ["Informações","Documentação","Ficha","Vínculos","Regras","Combate","Testar","Publicação"];
const eventos = { passivo:"Enquanto a condição for verdadeira", inicio:"Início do combate", rodada:"Início da rodada",
    turno:"Início do turno", fimTurno:"Fim do turno", fim:"Fim do combate", uso:"Ao usar uma habilidade" };

function Opcoes({ titulo, valor, mudar, lista }) {
    return <label>{titulo}<select value={valor} onChange={e=>mudar(e.target.value)}>
        {Object.entries(lista).map(([id,n])=><option key={id} value={id}>{n}</option>)}
    </select></label>;
}

function Lista({ itens, definir, novo, titulo, children }) {
    return <div className="st-pilha">
        {itens.map((a,i) => <section className="st-bloco" key={a.id}>
            <div className="st-acoes"><b>{titulo} {i+1}</b>
                <button className="ms-secundario" onClick={()=>definir(itens.filter(x=>x!==a))}>Remover {titulo.toLowerCase()}</button>
            </div>
            {children(a, dados => definir(itens.map(x=>x===a ? {...a,...dados}:x)))}
        </section>)}
        <button className="ms-secundario" onClick={()=>definir([...itens,{...novo,id:crypto.randomUUID()}])}><Icone nome="mais"/>{titulo}</button>
    </div>;
}

function Regras({ item, mudar }) {
    const campos = camposRegra(item.modelo);
    const alvo = Object.keys(campos)[0];
    return <>
        <p>Os bônus contínuos são calculados sobre os valores originais. Use os eventos para alterações pontuais.</p>
        <Lista titulo="Regra" itens={item.regras} definir={regras=>mudar({regras})}
            novo={{nome:"",evento:"passivo",condicoes:[],acoes:[]}}>
            {(r,editar)=><>
                <label>Nome da regra<input value={r.nome} placeholder="Fúria do berserker" onChange={e=>editar({nome:e.target.value})}/></label>
                <Opcoes titulo="Quando" lista={eventos} valor={r.evento} mudar={evento=>editar({evento})}/>
                <Ajuda tema="condicoes" texto="Quando usar E ou OU?"/>
                <Opcoes titulo="Se" lista={{e:"Todas as condições (E)",ou:"Qualquer condição (OU)"}} valor={r.ou?"ou":"e"} mudar={v=>editar({ou:v==="ou"})}/>
                <Lista titulo="Condição" itens={r.condicoes} definir={condicoes=>editar({condicoes})} novo={{campo:"vida%",op:"<=",valor:30,item:""}}>
                    {(c,set)=><div className="st-grade">
                        <Opcoes titulo="Campo" lista={{"":"Escolher campo","vida%":"Vida (%)",equipado:"Item equipado",...campos}} valor={["vida%","equipado"].includes(c.campo)||campos[c.campo]?c.campo:""} mudar={campo=>set({campo})}/>
                        {c.campo==="equipado" ? <label>Nome do item<input value={c.item} onChange={e=>set({item:e.target.value})}/></label> : <>
                            <Opcoes titulo="Comparação" lista={{"<=":"Até",">=":"A partir de","=":"Igual a"}} valor={c.op} mudar={op=>set({op})}/>
                            <label>Valor<input type="number" value={c.valor} onChange={e=>set({valor:+e.target.value})}/></label>
                        </>}
                    </div>}
                </Lista>
                <div className="guia-titulo"><h3>Então</h3><Ajuda tema="acoes" texto="Como calcular?"/></div>
                <Lista titulo="Ação" itens={r.acoes} definir={acoes=>editar({acoes})} novo={{alvo,valor:1}}>
                    {(a,set)=><div className="st-grade">
                        <Opcoes titulo="Alterar" lista={{"":"Escolher campo",...campos}} valor={campos[a.alvo]?a.alvo:""} mudar={alvo=>set({alvo})}/>
                        <label>Somar ou subtrair<input type="number" value={a.valor} onChange={e=>set({valor:+e.target.value})}/></label>
                        <Opcoes titulo="Multiplicar por" lista={{"":"Valor fixo",...campos,...(a.fonte && !campos[a.fonte]?{[a.fonte]:"Campo indisponível"}:{})}} valor={a.fonte??""} mudar={fonte=>set({fonte})}/>
                    </div>}
                </Lista>
            </>}
        </Lista>
    </>;
}

function Configurar({ item, mudar, combate }) {
    const { modelo, mecanica:m } = item;
    const set = dados=>mudar({mecanica:{...m,...dados}});
    const atributos = ativo(modelo,"atributos") ? modelo.grupos.atributos[0].valores : [];
    const pericias = ativo(modelo,"myMaster") ? modelo.grupos.myMaster[0].valores : [];
    const opcoes = itens=>Object.fromEntries(itens.map(a=>[a.id,a.nome]));
    if (combate) return <>
        <label><input type="checkbox" checked={m.combate} onChange={e=>set({combate:e.target.checked})}/> Usar rodadas e turnos</label>
        {m.combate && <div className="st-grade">
            <Opcoes titulo="Iniciativa automática" valor={m.iniciativa} lista={{"":"Sem iniciativa",...opcoes(pericias)}} mudar={iniciativa=>set({iniciativa})}/>
            <Opcoes titulo="Ordem" valor={m.ordem} lista={{desc:"Maior primeiro",asc:"Menor primeiro"}} mudar={ordem=>set({ordem})}/>
            <Opcoes titulo="Desempate" valor={m.desempate??"chegada"} lista={{chegada:"Ordem de entrada",nome:"Nome"}} mudar={desempate=>set({desempate})}/>
            <Opcoes titulo="Visibilidade" valor={m.visibilidade} lista={{privada:"Só o mestre",parcial:"Aliados",completa:"Todos os participantes"}} mudar={visibilidade=>set({visibilidade})}/>
        </div>}
    </>;
    return <>
        <div className="st-grade">
            <Opcoes titulo="Dado" lista={Object.fromEntries(tipos.map(n=>[n,"D"+n]))} valor={m.dado} mudar={v=>set({dado:+v})}/>
            <Opcoes titulo="Atributo" valor={m.usar} mudar={usar=>set({usar})} lista={{bonus:"Somar ao bônus",dados:"Determinar quantidade",nenhum:"Não somar"}}/>
            {m.usar!=="dados" && <label>Quantidade<input type="number" min="1" max="1000" value={m.quantidade} onChange={e=>set({quantidade:+e.target.value})}/></label>}
            <Opcoes titulo="Resultado" valor={m.modo} mudar={modo=>set({modo})} lista={metodos}/>
            {m.modo==="sucessos" && <label>Sucesso a partir de<input type="number" value={m.limiar??4} onChange={e=>set({limiar:+e.target.value})}/></label>}
        </div>
        <div className="guia-titulo"><h3>Vínculos das maestrias</h3><Ajuda tema="pericias" texto="Como escolher?"/></div>
        <p>O bônus da maestria entra em cada teste. Deixe o atributo livre para o jogador escolher.</p>
        <div className="st-grade">{pericias.map(p=><Opcoes key={p.id} titulo={p.nome} lista={{"":"Escolha do jogador",...opcoes(atributos)}}
            valor={item.vinculos[p.id]??""} mudar={a=>mudar({vinculos:{...item.vinculos,[p.id]:a}})}/>)}</div>
    </>;
}

export default function Construtor({ inicial, aplicar, voltar, salvar, importar, ocupado }) {
    const [item, definir] = useState(inicial);
    const [processando, bloquearCapa] = useState(false);
    const [passo, ir] = useState(aplicar ? 2 : 0);
    const [ficha, abrir] = useState("");
    const [erro, avisar] = useState("");
    const [descartar, confirmar] = useState(false);
    const nav = useDeslize();
    const sistema = item.tipo==="sistema";
    const ordem = sistema ? [0,1,3,4,5,2,6,7] : [0,2,6,7];
    const pos = ordem.indexOf(passo);
    const revisar = sistema ? pendencias(item) : [];
    const mudar = dados=>{ definir(anterior=>({...anterior,...dados})); avisar(""); };
    if (ficha) return <EditorModelo sistemaTeste={sistema ? item : null} inicial={item.modelo} jogador={ficha==="previa"} voltar={()=>abrir("")}
        salvar={async modelo=>{ mudar({modelo}); abrir(""); return "Ficha atualizada."; }} integrado/>;
    return <div className="st-pilha">
        <div className="st-acoes">
            <button className="ms-secundario" onClick={()=>item===inicial ? voltar() : confirmar(true)}><Icone nome="voltar"/> Voltar</button>
            <h1>{item.nome || (sistema ? "Novo sistema" : "Novo modelo")}</h1>
        </div>
        {sistema && revisar.length>0 && passo!==4 && <div className="st-acoes">
            <p>Confira os campos e as ações de {revisar.join(", ")}.</p>
            <button className="ms-secundario" disabled={processando} onClick={()=>ir(4)}>Revisar regras</button>
        </div>}
        {descartar && <div className="st-acoes">Descartar alterações?
            <button onClick={()=>confirmar(false)}>Continuar editando</button><button onClick={voltar}>Descartar</button></div>}
        <nav className="ficha-abas" ref={nav}>{ordem.map(n=><button key={n} aria-pressed={passo===n} disabled={processando} onClick={()=>ir(n)}>{etapas[n]}</button>)}</nav>
        <section key={passo} className="st-bloco st-etapa">
            <div className="guia-titulo">
                <h2>{etapas[passo]}</h2>
                <Ajuda tema={!sistema && passo===6 ? "testarModelo" : etapas[passo]}
                    mecanica={passo===3 ? item.mecanica : undefined}/>
            </div>
            {passo===0 && <>
                <label>Nome<input maxLength={80} value={item.nome} onChange={e=>mudar({nome:e.target.value})}/></label>
                <label>Descrição<textarea rows={4} value={item.descricao} onChange={e=>mudar({descricao:e.target.value})}/></label>
                <Capa valor={item.capa} alterar={capa => mudar({capa})} processando={processando} bloquear={bloquearCapa}/>
                <h3>Categorias</h3><div className="st-tags">{categorias.map(c=><button key={c} aria-pressed={item.categorias.includes(c)}
                    onClick={()=>mudar({categorias:item.categorias.includes(c)?item.categorias.filter(x=>x!==c):[...item.categorias,c]})}>{c}</button>)}</div>
            </>}
            {passo===1 && <Lista titulo="Capítulo" itens={item.capitulos} novo={{titulo:"",texto:"",exemplo:""}} definir={capitulos=>mudar({capitulos})}>
                {(c,set)=><>{["titulo","texto","exemplo"].map((k,i)=><label key={k}>{["Título","Regras e explicações","Exemplo prático (opcional)"][i]}
                    <textarea rows={[1,7,3][i]} value={c[k]} onChange={e=>set({[k]:e.target.value})}/></label>)}</>}
            </Lista>}
            {passo===2 && <>
                <h3>{item.modelo.nome}</h3>
                <p>Use a estrutura inicial ou adapte os módulos. Os campos do personagem são opcionais.</p>
                <div className="st-acoes">
                    <button onClick={()=>abrir("editor")}>Editar ficha</button>
                    <button className="ms-secundario" onClick={()=>abrir("previa")}>Ver como jogador</button>
                    {sistema && <button className="ms-secundario" onClick={()=>importar(item)}>Importar ficha</button>}
                </div>
            </>}
            {(passo===3 || passo===5) && <Configurar item={item} mudar={mudar} combate={passo===5}/>}
            {passo===4 && <Regras item={item} mudar={mudar}/>}
            {passo===6 && <><button onClick={()=>abrir("previa")}>Preencher ficha de teste</button>
                <p>Altere os valores e experimente as rolagens. Os testes não afetam campanhas.</p></>}
            {passo===7 && <>
                <Opcoes titulo="Visibilidade" valor={item.visibilidade} mudar={visibilidade=>mudar({visibilidade})}
                    lista={{privado:"Privado",codigo:"Não listado · apenas por código",publico:"Público"}}/>
                <p>{item.visibilidade==="privado" ? "Só você terá acesso." : "Quem tiver acesso poderá copiar e adaptar o conteúdo, inclusive a ficha."}</p>
                <p>Salvar cria uma versão independente das campanhas em andamento.</p>
                <button disabled={ocupado} onClick={()=>{const erro=verificar(item); if(erro) avisar(erro); else salvar(item);}}>Salvar {sistema?"sistema":"modelo"}</button>
            </>}
            {erro && <p role="alert">{erro}</p>}
        </section>
        <div className="st-acoes">
            {!!pos && <button className="ms-secundario" onClick={()=>ir(ordem[pos-1])}>Anterior</button>}
            {passo!==7 && <button disabled={processando} onClick={()=>ir(ordem[pos+1])}>Continuar</button>}
        </div>
    </div>;
}
