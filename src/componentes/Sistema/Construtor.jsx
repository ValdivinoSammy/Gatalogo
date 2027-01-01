import PreviaPares from "./PreviaPares.jsx";
import OpcoesFicha from "./OpcoesFicha.jsx";
import ResumoRegra from "./ResumoRegra.jsx";
import { nomeMaestrias } from "../../services/modelos.js";
import Capa from "./Capa.jsx";
import Ajuda from "./Ajuda.jsx";
import { useLayoutEffect, useRef, useState } from "react";
import Icone from "../Icone.jsx";
import "./oficina.css";
import { tipos } from "../Campanha/Dados/rolagens.js";
import EditorModelo from "./EditorModelo.jsx";
import { operadoresPar, paresComuns, destinosComuns, ativo, categorias, condicoesRegra, camposRegra, metodos, verificar, pendencias } from "./motor.js";


const dicasFicha = {
    Progressão: "Ative o campo Nível e escolha quais campos podem receber bônus.",
    Vínculos: "As opções vêm das abas Atributos e {aba} da ficha.",
    Regras: "As opções dependem dos campos e tabelas da ficha. Para comparar bônus, crie uma segunda tabela em {aba}.",
    Combate: "Para definir a iniciativa, confira as abas Atributos e {aba} da ficha.",
    Permissões: "As automações só funcionam nos módulos ativos da ficha.",
};

const etapas = ["Informações","Documentação","Ficha","Vínculos","Regras","Combate","Testar","Publicação","Classes e raças","Progressão","Permissões"];
const eventos = { passivo:"Enquanto a condição for verdadeira", inicio:"Início do combate", rodada:"Início da rodada",
    turno:"Início do turno", fimTurno:"Fim do turno", fim:"Fim do combate", uso:"Ao usar uma habilidade" };

function Opcoes({ titulo, valor, mudar, lista, modelo, catalogos }) {
    return <label>{titulo}<select value={valor} onChange={e=>mudar(e.target.value)}>
        {modelo ? <OpcoesFicha modelo={modelo} lista={lista} catalogos={catalogos}/> : Object.entries(lista).map(([id,n])=><option key={id} value={id}>{n}</option>)}
    </select></label>;
}

function Lista({ itens, definir, novo, titulo, children }) {
    return <div className="st-pilha">
        {itens.map((a,i) => <section className="st-bloco" key={a.id}>
            <div className="st-acoes"><b>{titulo} {i+1}</b>
                <button data-tom="perigo" className="ms-secundario" onClick={()=>definir(itens.filter(x=>x!==a))}>Remover {titulo.toLowerCase()}</button>
            </div>
            {children(a, dados => definir(itens.map(x=>x===a ? {...a,...dados}:x)))}
        </section>)}
        <button className="ms-secundario" onClick={()=>definir([...itens,{...novo,id:crypto.randomUUID()}])}><Icone nome="mais"/>{titulo}</button>
    </div>;
}

function Alcance({ modelo, regra, editar }) {
    const pares = paresComuns(modelo, regra.par);
    const invalida = regra.maestria && !pares.some(([a]) => a.id === regra.maestria);
    const escolhas = Object.fromEntries(pares.map(([a,b]) =>
        [a.id, "Apenas em " + (a.nome === b.nome ? a.nome : a.nome + " / " + b.nome)]));
    return <div>
        <Opcoes titulo={"Aplicar em · "+nomeMaestrias(modelo)} valor={regra.maestria || ""}
            lista={{"":"Aplicar em todas", ...escolhas, ...(invalida ? {[regra.maestria]:"Par indisponível"} : {})}}
            mudar={maestria => editar({ maestria })}/>
        {(!pares.length || invalida) && <small role="alert">{!pares.length
            ? "As tabelas precisam ter pelo menos um nome em comum. Revise a ficha."
            : "Esse par mudou. Escolha novamente onde aplicar o efeito."}</small>}
    </div>;
}

function Criterios({ regra, modelo, editar }) {
    const tabelas = modelo.grupos.myMaster;
    const par = tabelas.find(t=>t.id===regra.par);
    if (!par) return <p role="alert">Escolha outra tabela para a comparação.</p>;
    const alterar = (i,dados) => editar({criteriosPar:regra.criteriosPar.map((c,j)=>i===j ? {...c,...dados} : c)});
    return <div className="pares-config">
        <p>O mesmo par precisa atender aos <strong>dois critérios</strong>. Escolha se cada lado considera efeitos temporários.</p>
        {[tabelas[0],par].map((t,i)=>{
            const c=regra.criteriosPar[i];
            return <fieldset key={t.id}>
                <legend>{t.nome}</legend>
                <Opcoes titulo="Valor usado" valor={c.atual?"atual":"base"}
                    lista={{base:"Bônus de base",atual:"Bônus atual, com efeitos"}}
                    mudar={v=>alterar(i,{atual:v==="atual"})}/>
                <Opcoes titulo="Comparação" valor={c.op} lista={operadoresPar} mudar={op=>alterar(i,{op})}/>
                <label>Limite<input type="number" step="any" required value={c.valor} aria-invalid={c.valor===""}
                    onChange={e=>alterar(i,{valor:e.target.value===""?"":Number(e.target.value)})}/></label>
            </fieldset>;
        })}
    </div>;
}

function Regras({ item, mudar }) {
    const campos = camposRegra(item.modelo);
    const alvo = Object.keys(campos)[0];
    const origens=Object.fromEntries(item.modelo.campos.flatMap(c=>(c.catalogo||[]).map(o=>[o.id,c.nome+" · "+o.nome])));
    const tabelas=Object.fromEntries(item.modelo.grupos.myMaster.slice(1).map(t=>[t.id,t.nome]));
    const fontes=condicoesRegra(item.modelo);
    const grupos=item.modelo.grupos;
    const pericias=new Set(grupos.myMaster.flatMap(t=>t.valores.map(x=>x.id)));
    return <>
        <p>Um <Ajuda termo tema="mesa" passo="continuo" texto="bônus contínuo"/> preserva o valor de base. Use os eventos para alterações pontuais.</p>
        <Lista titulo="Regra" itens={item.regras} definir={regras=>mudar({regras})}
            novo={{nome:"",evento:"passivo",condicoes:[],acoes:[]}}>
            {(r,editar)=><>
                <label>Nome da regra<input value={r.nome} placeholder="Fúria do berserker" onChange={e=>editar({nome:e.target.value})}/></label>
                <Opcoes titulo="Quando" lista={eventos} valor={r.evento} mudar={evento=>editar({evento,destino:"proprio",par:"",maestria:"",criteriosPar:undefined,compararAtual:false,acoes:r.par?[]:r.acoes})}/>
                <div className="st-grade">
                    <Opcoes modelo={item.modelo} catalogos titulo="Quem ativa" lista={{"":"Qualquer personagem",...origens}} valor={r.origem||""} mudar={origem=>editar({origem})}/>
                    <Opcoes titulo={r.par?"Fichas afetadas":"Quem recebe"} lista={r.evento==="passivo"?{proprio:"Próprio personagem",aliados:"Outros aliados",grupo:"Grupo inteiro"}:{proprio:"Próprio personagem"}} valor={r.destino||"proprio"} mudar={destino=>editar({destino})}/>
                    {Object.keys(tabelas).length>0 && r.evento==="passivo" && <Opcoes titulo={nomeMaestrias(item.modelo)+" em comum com"} lista={{"":"Não comparar",...tabelas}} valor={r.par||""}
                        mudar={par=>editar({par,criteriosPar:par ? r.criteriosPar : undefined,maestria:par ? r.maestria : "",compararAtual:!!par&&!!r.compararAtual,acoes:r.acoes.map(a=>({...a,alvo:par?(r.par?a.alvo:"ambos"):alvo}))})}/>}
                </div>
                {["aliados","grupo"].includes(r.destino)&&<label><input type="checkbox" checked={!!r.acumular} onChange={e=>editar({acumular:e.target.checked})}/> Somar efeitos de vários aliados</label>}
                {r.par && <div className="st-grade">
                    <Opcoes titulo="O que conta como comum?" valor={r.criteriosPar?"personalizado":r.compararAtual?"atual":"base"}
                        lista={{base:"Treinados nas duas tabelas",atual:"Bônus atual positivo nas duas",personalizado:"Critério personalizado"}}
                        mudar={v=>editar({compararAtual:v==="atual",criteriosPar:v==="personalizado"
                            ? [5,2].map(valor=>({op:">",valor,atual:!!r.compararAtual})) : undefined})}/>
                    <Alcance modelo={item.modelo} regra={r} editar={editar}/>
                    {!r.criteriosPar && <p className="of-dica">{r.compararAtual
                        ? <>O <Ajuda tema="condicoes" termo passo="atual" texto="bônus atual"/> inclui equipamentos e efeitos temporários. Ele precisa ser <strong>maior que zero</strong> nas duas tabelas.</>
                        : <>Ambos precisam ser <Ajuda tema="Regras" irParaDefinicao nomeAba={nomeMaestrias(item.modelo)} texto="treinados"/>. O <strong>bônus de base</strong> deve ser <strong>maior que zero</strong> em cada tabela.</>}</p>}
                </div>}
                {r.par && r.criteriosPar && <Criterios regra={r} modelo={item.modelo} editar={editar}/>}
                {r.par && <div className="pares-aviso">
                    <strong>Condições gerais da regra (opcional)</strong>
                    <p>A comparação já está configurada. Cada par é avaliado separadamente.
                        Só adicione uma condição aqui se ela precisar valer para <strong>a regra inteira</strong>.</p>
                    <Ajuda tema="condicoes" passo="gerais" termo texto="Ver exemplo"/>
                </div>}
                {(!r.par || r.condicoes.length>1) && <Ajuda tema="condicoes" texto="Quando usar E ou OU?"/>}
                {(!r.par || r.condicoes.length>1) && <Opcoes titulo={r.par?"Combinar condições gerais":"Se"} lista={{e:"Todas as condições (E)",ou:"Qualquer condição (OU)"}} valor={r.ou?"ou":"e"} mudar={v=>editar({ou:v==="ou"})}/>}
                <Lista titulo="Condição" itens={r.condicoes} definir={condicoes=>editar({condicoes})} novo={{campo:"vida%",op:"<=",valor:30,item:""}}>
                    {(c,set)=><div className="st-grade">
                        <Opcoes modelo={item.modelo} titulo="Campo" lista={{"":"Escolher campo","vida%":"Vida (%)",equipado:"Item equipado",...fontes}} valor={["vida%","equipado"].includes(c.campo)||fontes[c.campo]?c.campo:""} mudar={campo=>set({campo,atual:false,outro:"",op:campos[campo]||["vida%","peso"].includes(campo)?">=":"=",valor:""})}/>
                        {c.campo==="equipado" ? <label>Nome do item<input value={c.item} onChange={e=>set({item:e.target.value})}/></label> : <>
                            {pericias.has(c.campo) && <Opcoes titulo="Valor usado" valor={c.atual?"atual":"base"}
                                lista={{base:"Bônus de base",atual:"Bônus atual, com efeitos"}}
                                mudar={v=>set({atual:v==="atual"})}/>}
                            <Opcoes titulo="Comparação" lista={{"<=":"Até",">=":"A partir de","=":"Igual a","!=":"Diferente",">":"Maior que","<":"Menor que",inclui:"Contém opção"}} valor={c.op} mudar={op=>set({op})}/>
                            <Opcoes modelo={item.modelo} titulo="Comparar com" lista={{"":"Valor fixo",...campos}} valor={c.outro||""} mudar={outro=>set({outro})}/>
                            {c.outro ? <label>Multiplicador<input type="number" value={c.fator??1} onChange={e=>set({fator:+e.target.value})}/></label> :
                            <label>Valor<input type={campos[c.campo]||["vida%","peso"].includes(c.campo)?"number":"text"} value={c.valor} onChange={e=>set({valor:e.target.value})}/></label>}
                        </>}
                    </div>}
                </Lista>
                <div className="guia-titulo"><h3>Então</h3><Ajuda tema="acoes" texto="Como calcular?"/></div>
                <Lista titulo="Ação" itens={r.acoes} definir={acoes=>editar({acoes})} novo={{alvo:r.par?"ambos":alvo,valor:1}}>
                    {(a,set)=><div className="st-grade">
                        <Opcoes modelo={r.par ? null : item.modelo} titulo={r.par?"Aplicar bônus em":"Alterar"} lista={r.par?destinosComuns(item.modelo,r.par):{"":"Escolher campo",...campos}} valor={a.alvo} mudar={alvo=>set({alvo})}/>
                        <label>Somar ou subtrair<input type="number" value={a.valor} onChange={e=>set({valor:+e.target.value})}/></label>
                        <Opcoes titulo="Multiplicar por" modelo={item.modelo} valor={a.fonte || ""} mudar={fonte=>set({fonte})}
                            lista={{"":"Valor fixo", ...campos, ...(a.fonte && !campos[a.fonte] ? {[a.fonte]:"Campo indisponível"} : {})}}/>
                    </div>}
                </Lista>
                <ResumoRegra regra={r} modelo={item.modelo}/>
                {r.par && <PreviaPares key={r.par} regra={r} modelo={item.modelo}/>}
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
        {m.combate && <label><input type="checkbox" checked={!!m.soRodadas} onChange={e=>set({soRodadas:e.target.checked})}/> Contar somente rodadas</label>}
        {m.combate && !m.soRodadas && <div className="st-grade">
            <label><input type="checkbox" checked={!!m.finalizar} onChange={e=>set({finalizar:e.target.checked})}/> Jogadores podem finalizar o próprio turno</label>
            <Opcoes modelo={modelo} titulo="Iniciativa automática" valor={m.iniciativa} lista={{"":"Sem iniciativa",livre:"Rolagem personalizada",...opcoes(atributos),...opcoes(pericias)}} mudar={iniciativa=>set({iniciativa})}/>
            <Opcoes titulo="Ordem" valor={m.ordem} lista={{desc:"Maior primeiro",asc:"Menor primeiro",manual:"Ordem manual"}} mudar={ordem=>set({ordem})}/>
            <Opcoes titulo="Desempate" valor={m.desempate??"chegada"} lista={{manual:"Nenhum · mestre decide",chegada:"Ordem de entrada",nome:"Nome",bonus:"Maior bônus",atributo:"Maior atributo",rolar:"Nova rolagem"}} mudar={desempate=>set({desempate})}/>
            {m.desempate==="atributo"&&<Opcoes titulo="Atributo de desempate" valor={m.desempatar||""} lista={{"":"Escolha um atributo",...opcoes(atributos)}} mudar={desempatar=>set({desempatar})}/>}
            {m.iniciativa==="livre"&&<>
                <Opcoes titulo="Dado de iniciativa" lista={Object.fromEntries(tipos.map(d=>[d,"D"+d]))} valor={m.face??20} mudar={v=>set({face:+v})}/>
                <label>Quantidade<input type="number" min="1" max="1000" value={m.qtd??1} onChange={e=>set({qtd:+e.target.value})}/></label>
                <label>Modificador<input type="number" value={m.mod??0} onChange={e=>set({mod:+e.target.value})}/></label>
            </>}
            <Opcoes titulo="Visibilidade" valor={m.visibilidade} lista={{privada:"Só o mestre",parcial:"Aliados",atual:"Turno atual",completa:"Todos os participantes"}} mudar={visibilidade=>set({visibilidade})}/>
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
        <div className="guia-titulo"><h3>Vínculos de {nomeMaestrias(modelo)}</h3><Ajuda nomeAba={nomeMaestrias(modelo)} tema="pericias" texto="Como escolher?"/></div>
        <p>Cada teste inclui o bônus correspondente. Deixe o atributo livre para o jogador escolher.</p>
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
    const [mini, recolher] = useState(()=>window.matchMedia("(max-width:780px)").matches);
    const [tag, digitar] = useState("");
    const sistema = item.tipo==="sistema";
    const ordem = sistema ? [0,1,8,2,9,3,4,5,10,6,7] : [0,2,6,7];
    const pos = ordem.indexOf(passo);
    const dica = sistema && dicasFicha[etapas[passo]];
    const atalho = useRef(null);
    const retorno = useRef(null);
    useLayoutEffect(() => {
        if (retorno.current === null) return;
        if (ficha) {
            window.scrollTo({top:0, behavior:"instant"});
        } else {
            atalho.current?.focus({preventScroll:true});
            window.scrollTo({top:retorno.current, behavior:"instant"});
            retorno.current = null;
        }
    }, [ficha]);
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
        <div className="of-grade" data-mini={mini}>
            <aside className="of-nav">
                <button aria-expanded={!mini} aria-label="Etapas do editor" onClick={()=>recolher(!mini)}><Icone nome="menu"/><span>{mini ? (pos+1)+" / "+ordem.length+" · "+etapas[passo] : "Etapas"}</span></button>
                {ordem.map((n,i)=><button key={n} title={etapas[n]} aria-label={etapas[n]} aria-current={passo===n?"step":undefined}
                    disabled={processando} onClick={()=>{ir(n); if(window.matchMedia("(max-width:780px)").matches) recolher(true)}}>
                    <b>{i+1}</b><span>{etapas[n]}{![0,2,7].includes(n)&&<small>Opcional</small>}</span>
                </button>)}
            </aside>
            <div className="st-pilha">
        <section key={passo} className="st-bloco st-etapa">
            <div className="guia-titulo">
                <h2>{etapas[passo]}</h2>
                <Ajuda nomeAba={nomeMaestrias(item.modelo)} tema={!sistema && passo===6 ? "testarModelo" : etapas[passo]}
                    mecanica={passo===3 ? item.mecanica : undefined}/>
            </div>
            {dica && <div className="of-dica of-atalho">
                <div><strong>Não encontrou o que procurava?</strong><p>{dica.replace("{aba}",()=>nomeMaestrias(item.modelo))}</p></div>
                <button ref={atalho} className="ms-secundario" data-tom="info" onClick={()=>{
                    retorno.current = window.scrollY;
                    abrir("editor");
                }}><Icone nome="editar"/> Editar ficha</button>
            </div>}
            {passo===0 && <>
                {sistema && <p className="of-dica">Para um RPG simples, dê um nome ao sistema, confira a ficha e salve. <strong>Vínculos, Regras e Combate são opcionais.</strong> Use essas ferramentas para automatizar cálculos, efeitos e turnos quando precisar.</p>}
                <div className="of-info">
                <Capa titulo={sistema?"Capa do sistema":"Capa do modelo"} valor={item.capa} alterar={capa=>mudar({capa})} processando={processando} bloquear={bloquearCapa}/>
                <div className="st-pilha">
                <label>Nome<input maxLength={80} value={item.nome} onChange={e=>mudar({nome:e.target.value})}/></label>
                <label>Descrição<textarea rows={4} value={item.descricao} onChange={e=>mudar({descricao:e.target.value})}/></label>
                </div>
                <div className="of-tags"><h3>Categorias</h3>
                <div className="st-tags">{[...new Set([...categorias,...item.categorias])].map(c=><button key={c} aria-pressed={item.categorias.includes(c)}
                    onClick={()=>mudar({categorias:item.categorias.includes(c)?item.categorias.filter(x=>x!==c):[...item.categorias,c]})}>{c}</button>)}</div>
                <form onSubmit={e=>{
                    e.preventDefault();
                    const nome=tag.replace(/^#+/,"").trim().replace(/\s+/g," ");
                    if(!nome)return;
                    const valor=[...categorias,...item.categorias].find(x=>x.localeCompare(nome,"pt-BR",{sensitivity:"base"})===0)??nome;
                    mudar({categorias:[...new Set([...item.categorias,valor])]});digitar("");
                }}><input placeholder="Tag personalizada" aria-label="Tag personalizada" maxLength={36} value={tag} onChange={e=>digitar(e.target.value)}/>
                <button aria-label="Adicionar tag" disabled={!tag.trim()}><Icone nome="mais"/></button></form></div></div>
            </>}
            {passo===1 && <Lista titulo="Capítulo" itens={item.capitulos} novo={{titulo:"",texto:"",exemplo:""}} definir={capitulos=>mudar({capitulos})}>
                {(c,set)=><>{["titulo","texto","exemplo"].map((k,i)=><label key={k}>{["Título","Regras e explicações","Exemplo prático (opcional)"][i]}
                    <textarea rows={[1,7,3][i]} value={c[k]} onChange={e=>set({[k]:e.target.value})}/></label>)}</>}
            </Lista>}
            {passo===8 && <Origens item={item} mudar={mudar}/>}
            {passo===9 && <Progressao item={item} mudar={mudar}/>}
            {passo===10 && <Permissoes item={item} mudar={mudar}/>}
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
                <p>Altere os valores e experimente as rolagens. Os testes <strong>não afetam campanhas</strong>.</p></>}
            {passo===7 && <>
                <Opcoes titulo="Visibilidade" valor={item.visibilidade} mudar={visibilidade=>mudar({visibilidade})}
                    lista={{privado:"Privado",codigo:"Não listado · apenas por código",publico:"Público"}}/>
                {item.visibilidade==="publico" && <p>Seu @ e sua foto de perfil aparecem junto da publicação na Comunidade.</p>}
                <p>{item.visibilidade==="privado" ? "Só você terá acesso." : "Quem tiver acesso poderá copiar e adaptar o conteúdo, inclusive a ficha."}</p>
                <p>Salvar cria uma <Ajuda tema="Publicação" termo passo="versao" texto="nova versão"/>. As campanhas em andamento <strong>não mudam automaticamente</strong>.</p>
                <button data-tom="sucesso" disabled={ocupado} onClick={()=>{const erro=verificar(item); if(erro) avisar(erro); else salvar(item);}}>Salvar {sistema?"sistema":"modelo"}</button>
            </>}
            {erro && <p role="alert">{erro}</p>}
        </section>
        <div className="st-acoes">
            {!!pos && <button className="ms-secundario" onClick={()=>ir(ordem[pos-1])}>Anterior</button>}
            {passo!==7 && <button disabled={processando} onClick={()=>ir(ordem[pos+1])}>Continuar</button>}
            </div></div>
        </div>
    </div>;
}

function Origens({item,mudar}) {
    const m=item.modelo;
    const salvar=campos=>mudar({modelo:{...m,campos}});
    const campos=m.campos.filter(c=>["classe","raca"].includes(c.id)||c.catalogo);
    const [nome,setNome]=useState("");
    const [ocupado,bloquear]=useState(false);
    return <>
        <p>Configure as opções que cada jogador poderá escolher. Sem opções, o campo continua livre. Os bônus ficam em Progressão e Regras.</p>
        {campos.map(c=>{
            const set=dados=>salvar(m.campos.map(x=>x.id===c.id?{...x,...dados}:x));
            return <details className="st-bloco" key={c.id}>
                <summary>{c.nome} · {c.catalogo?.length??0} opções</summary>
                <div className="st-pilha"><div className="st-grade">
                    <label>Categoria<input value={c.nome} onChange={e=>set({nome:e.target.value})}/></label>
                    <Opcoes titulo="Alterações" lista={{livre:"Livres",aprovar:"Com aprovação",fixa:"Permanente"}} valor={c.troca||"livre"} mudar={troca=>set({troca})}/>
                    <label><input type="checkbox" checked={c.formato==="multi"} onChange={e=>set({formato:e.target.checked?"multi":""})}/> Permitir várias escolhas</label>
                </div>
                <Lista titulo="Opção" itens={c.catalogo??[]} novo={{nome:""}} definir={catalogo=>set({catalogo})}>
                    {(o,editar)=><><div className="st-grade">
                        <Capa titulo="Ilustração" valor={o.capa} alterar={capa=>editar({capa})} processando={ocupado} bloquear={bloquear}/>
                        <div className="st-pilha">
                            <label>Nome<input value={o.nome} maxLength={48} onChange={e=>editar({nome:e.target.value})}/></label>
                            <label>Descrição<textarea rows="4" value={o.descricao||""} onChange={e=>editar({descricao:e.target.value})}/></label>
                        </div>
                    </div><div className="st-grade">
                    {Object.entries({tracos:"Características e resistências",habilidades:"Habilidades",restricoes:"Requisitos e restrições"}).map(([k,v])=>
                        <label key={k}>{v}<textarea value={o[k]||""} onChange={e=>editar({[k]:e.target.value})}/></label>)}
                    </div></>}
                </Lista></div>
            </details>;
        })}
        <form className="st-acoes" onSubmit={e=>{
            e.preventDefault();
            if(!nome.trim())return;
            salvar([...m.campos,{id:crypto.randomUUID(),nome:nome.trim(),tipo:"texto",catalogo:[]}]);setNome("");
        }}><input placeholder="Clã, linhagem, facção…" aria-label="Nova categoria" value={nome} maxLength={40} onChange={e=>setNome(e.target.value)}/><button>Adicionar categoria</button></form>
    </>;
}

function Progressao({item,mudar}) {
    const campos=camposRegra(item.modelo);
    const origens=item.modelo.campos.flatMap(c=>(c.catalogo||[]).map(o=>[o.id,c.nome+" · "+o.nome]));
    return <>
        <p>Escolha o <strong>nível mínimo</strong> para ganhar uma habilidade ou bônus. O efeito dura enquanto os requisitos forem atendidos.</p>
        <Lista titulo="Marco" itens={item.marcos||[]} definir={marcos=>mudar({marcos})} novo={{nome:"",nivel:1,valor:0,alvo:""}}>
            {(m,set)=><div className="st-grade">
                <label>Habilidade ou benefício<input value={m.nome} onChange={e=>set({nome:e.target.value})}/></label>
                <label>Nível mínimo<input type="number" min="1" value={m.nivel} onChange={e=>set({nivel:+e.target.value})}/></label>
                <Opcoes modelo={item.modelo} catalogos titulo="Disponível para" valor={m.origem||""} mudar={origem=>set({origem})} lista={{"":"Todos",...Object.fromEntries(origens)}}/>
                <Opcoes modelo={item.modelo} titulo="Bônus em" lista={{"":"Sem bônus",...campos}} valor={m.alvo} mudar={alvo=>set({alvo})}/>
                {m.alvo && <label>Valor<input type="number" value={m.valor} onChange={e=>set({valor:+e.target.value})}/></label>}
            </div>}
        </Lista>
    </>
}

function Permissoes({item,mudar}){
    const p=item.permissoes||{};
    return <>
        <p>O jogador pode automatizar ações apenas na <strong>própria ficha</strong>. Cura e bônus positivos exigem <Ajuda termo tema="mesa" passo="aprovacao" texto="aprovação do mestre"/>.</p>
        {Object.entries({ativar:"Permitir automações dos jogadores",aprovar:"Exigir aprovação para todas",equipamentos:"Equipamentos",habilidades:"Habilidades",magias:"Magias",personalizadas:"Módulos personalizados"}).map(([k,v])=>
            <label key={k}><input type="checkbox" disabled={k!=="ativar"&&!p.ativar} checked={!!p[k]} onChange={e=>mudar({permissoes:{...p,[k]:e.target.checked}})}/> {v}</label>)}
    </>;
}
