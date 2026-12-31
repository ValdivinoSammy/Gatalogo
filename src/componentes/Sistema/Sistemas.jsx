import { prepararSistema } from "./motor.js";
import { capaValida } from "./capa.js";
import Ajuda from "./Ajuda.jsx";
import Mecanicas from "./Mecanicas.jsx";
import Moderacao from "./Moderacao.jsx";
import { useEffect, useState } from "react";
import Carregamento from "../Carregamento.jsx";
import Segurar from "../Segurar.jsx";
import Icone from "../Icone.jsx";
import { useDeslize } from "../movimento.js";
import { categorias, nova } from "./motor.js";
import { servidor as api } from "./estudio.js";
import EditorModelo from "./EditorModelo.jsx";
import Portal from "./Portal.jsx";
import Construtor from "./Construtor.jsx";
import "./sistemas.css";
import "./estudio.css";

const versao = item => "v0."+item.versao;
const rotulos = { privado:"Privado",codigo:"Não listado",publico:"Público" };
function Catalogo({ lista, aba, abrir, destino }) {
    const [busca, buscar] = useState("");
    const [categoria, filtrar] = useState("");
    const [ordem, ordenar] = useState("curtidas");
    const [curtidos, marcar] = useState(false);
    const [pagina, ir] = useState(0);
    const encontrados = lista.filter(i=>(!curtidos || i.curtido) && (!categoria || i.categorias.includes(categoria))
        && (i.nome+" @"+(i.autor??"")+" "+i.categorias.join(" ")).toLowerCase().includes(busca.toLowerCase().trim()));
    if (aba !== "meus") encontrados.sort((a,b)=>(ordem==="data"?0:b[ordem]-a[ordem]) || b.data.localeCompare(a.data));
    const paginas = Math.max(1,Math.ceil(encontrados.length/12));
    const atual = Math.min(paginas-1,pagina);
    return <>
        <div className="st-filtros" onChange={()=>ir(0)}>
            <input type="search" aria-label="Buscar" placeholder="Nome, @criador ou tag" value={busca} onChange={e=>buscar(e.target.value)}/>
            <select aria-label="Categoria" value={categoria} onChange={e=>filtrar(e.target.value)}>
                <option value="">Todas as categorias</option>{[...new Set([...categorias,...lista.flatMap(i=>i.categorias)])].map(c=><option key={c}>{c}</option>)}
            </select>
            {aba!=="meus" && <>
                <select aria-label="Ordenação" value={ordem} onChange={e=>ordenar(e.target.value)}>
                    <option value="curtidas">Mais curtidos</option><option value="importacoes">Mais importados</option>
                    <option value="data">Recentes</option><option value="tendencia">Tendências · 7 dias</option>
                </select>
                <label><input type="checkbox" checked={curtidos} onChange={e=>marcar(e.target.checked)}/> Curtidos por mim</label>
            </>}
        </div>
        <p>{encontrados.length} resultados · Página {atual+1} de {paginas}</p>
        <div className="st-cards">{encontrados.slice(atual*12,atual*12+12).map(i=>
            <button key={i.id} className="st-card" onClick={()=>abrir(i)}>
                <span>{aba==="meus" ? rotulos[i.visibilidade] : i.categorias[0]??"Geral"} <small>{versao(i)}</small></span>
                <strong>{i.nome}</strong><small>@{i.autor||"jogador"}</small>
                <span className="st-resumo">{i.descricao || i.categorias.join(" · ") || (destino?"Usar esta ficha":"Ver detalhes")}</span>
                <span className="st-rodape"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" fill={i.curtido?"currentColor":"none"} strokeWidth="2" aria-label="Curtidas"><path d="M12 21 3 12C-3 4 7 0 12 6 17 0 27 4 21 12Z"/></svg>
                    {i.curtidas} · {i.importacoes} importações</span>
            </button>)}</div>
        {!encontrados.length && <p className="maestria-vazia">{lista.length?"Nenhum resultado para esses filtros.":"Ainda não há criações aqui."}</p>}
        {paginas>1 && <div className="st-acoes"><button disabled={!atual} onClick={()=>ir(atual-1)}>Anterior</button>
            <button disabled={atual+1>=paginas} onClick={()=>ir(atual+1)}>Próxima</button></div>}
    </>;
}

function Obra({ item, voltar, editar, acao, importar, destino, sistemas, ocupado }) {
    const [previa, ver] = useState(false);
    const [escolher, escolherDestino] = useState(false);
    const [aviso, avisar] = useState("");
    const [substituir, confirmar] = useState(null);
    if (previa) return <EditorModelo inicial={item.modelo} sistemaTeste={item.tipo==="sistema"?item:null} jogador voltar={()=>ver(false)}/>;
    return <div className="st-pilha">
        <div className="st-acoes"><button className="ms-secundario" onClick={voltar}><Icone nome="voltar"/> Voltar</button>
            {item.meu && !destino && <button onClick={()=>editar(item)}>Editar</button>}</div>
        <article className="st-bloco">
            {capaValida(item.capa) && <img className="st-capa" src={item.capa} alt="" referrerPolicy="no-referrer" />}
            <small>@{item.autor||"jogador"} · {versao(item)} · {rotulos[item.visibilidade]}</small>
            <h1>{item.nome}</h1>
            <p>{item.categorias.join(" · ")}</p><p>{item.descricao}</p>
            {item.origem && <p>Adaptado de {item.origem}</p>}
            <div className="st-acoes"><button onClick={()=>ver(true)}>Visualizar ficha</button>
                {item.visibilidade==="publico" && <button aria-pressed={item.curtido} disabled={ocupado}
                    onClick={()=>acao("curtir",{marcar:!item.curtido})}>{item.curtido?"Curtido":"Curtir"} · {item.curtidas}</button>}
                {item.visibilidade!=="privado" && <button className="ms-secundario" onClick={async()=>{
                    try {await navigator.clipboard.writeText(item.codigo); avisar("Código copiado.");}
                    catch {avisar(item.codigo);}
                }}>Copiar código</button>}
                {item.tipo==="sistema" && !destino && <button onClick={()=>importar(null)}>Importar sistema completo</button>}
                <button onClick={()=>destino ? importar(destino) : escolherDestino(true)}>{destino?"Aplicar ficha ao sistema":item.tipo==="sistema"?"Importar somente a ficha":"Usar em um sistema"}</button>
            </div>
            {aviso && <p role="status">{aviso}</p>}
            {escolher && <div className="st-acoes"><button onClick={()=>importar(nova("sistema"))}>Novo sistema</button>
                {sistemas.map(s=><button key={s.id} onClick={()=>confirmar(s)}>{s.nome}</button>)}</div>}
            {substituir && <div className="st-acoes">
                <p>Substituir a ficha de <strong>{substituir.nome}</strong>? Confira o que muda ao <Ajuda termo tema="catalogo" passo="importar" texto="importar somente a ficha"/>. Revise as regras e os vínculos antes de salvar.</p>
                <button onClick={()=>confirmar(null)}>Cancelar</button>
                <button onClick={()=>importar(substituir)}>Continuar</button>
            </div>}
            {item.capitulos.map(c=><section key={c.id}><h2>{c.titulo}</h2><p>{c.texto}</p>
                {c.exemplo && <blockquote>Exemplo<br/>{c.exemplo}</blockquote>}</section>)}
            {item.tipo==="sistema" && <Mecanicas item={item}/>}
            <details><summary>Histórico de versões</summary>{item.historico?.map((v,i)=><p key={i}>v0.{i} · {new Date(v).toLocaleString("pt-BR")}</p>)}</details>
            {item.meu && !destino && <div className="st-acoes">
                <button className="ms-secundario" onClick={()=>editar({...item,id:crypto.randomUUID(),nome:(item.nome+" (cópia)").slice(0,80),versao:undefined,visibilidade:"privado",curtidas:0,importacoes:0,curtido:false})}>Duplicar</button>
                <Segurar disabled={ocupado} confirmar={()=>acao("excluir")}/>
            </div>}
            {!item.meu && <details><summary>Denunciar publicação</summary>
                <form className="st-pilha" onSubmit={e=>{e.preventDefault(); acao("denunciar",Object.fromEntries(new FormData(e.target)));}}>
                    <select name="motivo" aria-label="Motivo"><option>Direitos autorais</option><option>Privacidade</option><option>Abuso</option><option>Outro</option></select>
                    <textarea name="detalhe" placeholder="Detalhes opcionais"/><button disabled={ocupado}>Enviar denúncia</button>
                </form></details>}
        </article>
    </div>;
}

export default function Sistemas({ tipo, sair, comunidade, navegar }) {
    const [lista, listar] = useState(undefined);
    const [sucesso, informar] = useState("");
    const [entrada, revelar] = useState(false);
    const [falha, falhar] = useState(false);
    const [erro, avisar] = useState("");
    const [ocupado, bloquear] = useState(false);
    const [aba, ir] = useState(comunidade ? "sistema" : "meus");
    const [obra, ver] = useState(null);
    const [editor, editar] = useState(null);
    const [destino, escolher] = useState(null);
    const [tentativa, repetir] = useState(0);
    const nav = useDeslize();
    useEffect(()=>{
        let ativo=true;
        api("listar").then(d=>{if(ativo) listar(d);}).catch(()=>{if(ativo) falhar(true);});
        return ()=>{ativo=false;};
    },[tentativa]);
    async function executar(fn) {
        bloquear(true); avisar("");
        try { await fn(); } catch(e) { avisar(e.code==="P0001" || !e.code ? e.message : "Não foi possível concluir. Confira a conexão e tente novamente."); }
        finally { bloquear(false); }
    }
    function abrir(codigo) {
        return executar(async()=>{
            if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(codigo)) throw Error("Confira o código de importação.");
            const [item] = await api("abrir",{codigo});
            if (!item) throw Error("Código inválido ou criação privada.");
            informar("");
            ver(item);
        });
    }
    async function acao(nome, extra={}) {
        return executar(async()=>{
            await api(nome,{id:obra.id,codigo:obra.codigo,...extra});
            listar(await api("listar"));
            if (nome==="denunciar") avisar("Denúncia enviada para análise.");
            if (nome==="excluir") { ver(null); informar(""); }
            if (nome==="curtir") ver({...obra,curtido:!obra.curtido,curtidas:Number(obra.curtidas)+(obra.curtido?-1:1)});
        });
    }
    function importar(alvo) {
        executar(async()=>{
            const origem=obra.nome+" · @"+(obra.autor||"jogador")+" · "+versao(obra);
            const copia=structuredClone(obra.modelo);
            copia.id=crypto.randomUUID();
            const novo=alvo ? {...alvo,modelo:copia,vinculos:{},mecanica:{...alvo.mecanica,iniciativa:""},origem}
                : {...obra,modelo:copia,origem,id:crypto.randomUUID(),versao:undefined,visibilidade:"privado",curtidas:0,curtido:false,importacoes:0};
            if (!obra.meu) await api("importar",{id:obra.id,codigo:obra.codigo});
            editar(novo); ver(null); escolher(null); ir(comunidade ? "sistema" : "meus");
        });
    }
    if (falha) return <main className="st"><div className="st-bloco">
        <h2>Estúdio indisponível</h2>
        <p>Não foi possível carregar suas criações. Confira a conexão e tente novamente.</p>
        <button onClick={()=>{falhar(false); repetir(n=>n+1);}}>Tentar novamente</button>
    </div></main>;
    if (lista===undefined) return <Carregamento icone="fichas" mensagem="Buscando suas criações…"/>;
    if (lista===null) return <Portal sair={sair} ocupado={ocupado} erro={erro}
        aceitar={fechar=>executar(async()=>{
            await api("aceitar");
            const itens = await api("listar");
            await fechar();
            revelar(true);
            listar(itens);
        })}/>;
    const meus=lista.filter(i=>i.meu && i.tipo===tipo);
    const sistemas=lista.filter(i=>i.meu && i.tipo==="sistema");
    const modelos=tipo==="modelo";
    const primeiro=!comunidade && !modelos && !meus.length && !destino;
    const abas=destino ? {meus:"Meus modelos",modelo:"Modelos de fichas",sistema:"Sistemas públicos"} :
        comunidade ? {sistema:"Sistemas",modelo:"Modelos de fichas"} : {meus:"Meus sistemas",modelo:"Meus modelos de fichas"};
    return <main className={entrada ? "st st-chegada" : "st"} onAnimationEnd={e=>{if(e.animationName==="st-revelar") revelar(false);}}>
        {erro && <p className="st-aviso" role="alert">{erro}</p>}
        {editor ? <Construtor inicial={editor} aplicar={!!editor.origem} ocupado={ocupado}
            voltar={()=>{editar(null);avisar("");}}
            importar={item=>{escolher(item);editar(null);ir("meus");}}
            salvar={item=>executar(async()=>{await api("salvar",prepararSistema(item)); listar(await api("listar"));editar(null);if(comunidade && item.tipo==="sistema") return navegar("Sistema");ir(comunidade ? item.tipo : "meus");informar(item.nome+" salvo"+(item.tipo!==tipo?" em Sistema → Meus sistemas.":"."));})}/>
        : obra ? <Obra {...{item:obra,executar,acao,importar,destino,sistemas,ocupado}}
            editar={item=>{ver(null);editar(item);}} voltar={()=>{ver(null);avisar("");}}/>
        : <div className="st-pilha">
            {sucesso && <p className="st-aviso" role="status">{sucesso}</p>}
            <header className="ms-capa">
                <h1>{destino?"Importar ficha":comunidade?"Comunidade":modelos?"Modelos de Fichas":"Sistemas"}</h1>
                <p>{destino?<>A nova ficha <strong>substituirá a estrutura e os vínculos</strong> neste rascunho.</>:comunidade?"Descubra criações da comunidade. Importe um sistema completo ou aproveite só a ficha.":modelos?
                    "Desenvolva modelos de ficha para seus sistemas ou compartilhe suas criações com a comunidade.":
                    "Crie as regras do seu universo ou comece com um sistema da comunidade."}</p>
                <div className="st-acoes">
                    {destino ? <button onClick={()=>{editar(destino);escolher(null);ir(comunidade ? "sistema" : "meus");}}>Voltar ao sistema</button> :
                    !comunidade && <><button onClick={()=>editar(nova(tipo))}><Icone nome="mais"/> {modelos?"Criar modelo":"Criar sistema"}</button>
                        <button className="ms-secundario" onClick={()=>navegar("Comunidade")}>{modelos?"Explorar a comunidade":"Importar sistema"}</button>
                    </>}
                    <Ajuda tema={destino || comunidade ? "catalogo" : modelos ? "modelos" : "inicio"}/>
                </div>
            </header>
            <Moderacao abrir={abrir} atualizar={async()=>listar(await api("listar"))}/>
            <nav className="ficha-abas" ref={nav}>{Object.entries(abas).map(([id,n])=>
                <button key={id} aria-pressed={comunidade || destino ? id===aba : (id==="modelo")===modelos} onClick={()=>comunidade || destino ? ir(id) : navegar(id==="modelo"?"Modelos":"Sistema")}>{n}</button>)}</nav>
            {aba!=="meus" && <form className="st-acoes" onSubmit={e=>{e.preventDefault();abrir(e.target.codigo.value.trim());}}>
                <input name="codigo" placeholder="Código de importação" aria-label="Código de importação" required/>
                <button disabled={ocupado}>Abrir por código</button>
            </form>}
            {(!primeiro || aba!=="meus") && <>
                <h2>{!destino && modelos ? abas.modelo : abas[aba]}</h2>
                <Catalogo key={aba} {...{aba,destino}} abrir={i=>abrir(i.codigo)}
                    lista={aba==="meus" ? destino ? lista.filter(i=>i.meu && i.tipo==="modelo") : meus : lista.filter(i=>i.tipo===aba && i.visibilidade==="publico")}/>
            </>}
        </div>}
    </main>;
}
