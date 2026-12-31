import ValorRegra from "./ValorRegra.jsx";
import {useContext} from "react";
import {ContextoTestes} from "./ContextoTestes.js";
import Icone from "../Icone.jsx";
import { campoNovo, tiposCampo } from "../../services/modelos.js";

export function CamposModelo({ campos, atualizar, sugestoes = [], pessoais = false }) {
    function mudar(id, dados) {
        atualizar(campos.map(c => c.id === id ? { ...c, ...dados } : c));
    }
    return (
        <div className="ms-campos">
            {sugestoes.length > 0 && <div className="ms-sugestoes">
                {sugestoes.map(([nome, tipo]) => (
                    <button key={nome} className="ms-secundario" disabled={campos.some(c => c.nome === nome)}
                        onClick={() => atualizar([...campos, campoNovo(nome, tipo)])}>
                        <Icone nome="mais" tamanho={15} /> {nome}
                    </button>
                ))}
            </div>}
            {campos.map((c, i) => (
                <div key={c.id} className="ms-linha">
                    <input aria-label={"Nome do campo " + (i + 1)} value={c.nome} maxLength={40}
                        onChange={e => mudar(c.id, { nome: e.target.value })} placeholder="Nome do campo" />
                    <select aria-label={"Tipo do campo " + (i + 1)} disabled={!!c.catalogo} value={c.tipo}
                        onChange={e => mudar(c.id, { tipo: e.target.value, formato:"", exibir:"" })}>
                        {Object.entries(tiposCampo).map(([tipo, nome]) => <option key={tipo} value={tipo}>{nome}</option>)}
                    </select>
                    {c.tipo==="texto" && !c.catalogo && <select aria-label={"Formato de "+c.nome} value={c.formato||""} onChange={e=>mudar(c.id,{formato:e.target.value})}>
                        <option value="">Livre</option><option value="lista">Escolha única</option><option value="multi">Múltiplas escolhas</option>{pessoais && campos.some(x=>x.catalogo?.length) && <option value="entidade">Referência a categoria</option>}
                    </select>}
                    {c.formato==="entidade" && <select aria-label={"Categoria de "+c.nome} value={c.referencia||""} onChange={e=>mudar(c.id,{referencia:e.target.value})}>
                        <option value="">Selecione uma categoria</option>
                        {campos.filter(x=>x.catalogo?.length).map(x=><option key={x.id} value={x.id}>{x.nome}</option>)}
                    </select>}
                    {c.formato && c.formato!=="entidade" && !c.catalogo && <input value={c.opcoes??""} aria-label={"Opções de "+c.nome} placeholder="Opções separadas por vírgula" onChange={e=>mudar(c.id,{opcoes:e.target.value})}/>}
                    {c.tipo==="numero" && <select aria-label={"Exibição de "+c.nome} value={c.exibir||""} onChange={e=>mudar(c.id,{exibir:e.target.value})}>
                        <option value="">Número</option><option value="contador">Contador</option><option value="barra">Barra</option>{pessoais && <option value="calculado">Calculado pelas regras</option>}
                    </select>}
                    {c.exibir==="barra" && <input type="number" min="1" aria-label="Máximo" value={c.maximo??100} onChange={e=>mudar(c.id,{maximo:+e.target.value})}/>}
                    <button className="ms-remover" aria-label={"Remover campo " + (c.nome || i + 1)}
                        onClick={() => atualizar(campos.filter(item => item !== c))}><Icone nome="menos" /></button>
                </div>
            ))}
            <button className="ms-secundario" onClick={() => atualizar([...campos, campoNovo()])}>
                <Icone nome="mais" /> Adicionar campo
            </button>
        </div>
    );
}

export function Respostas({ campos, valores, atualizar, salvo, efeitos }) {
    const testes=useContext(ContextoTestes);
    if (!campos.length) return null;
    return (
        <div className="ms-respostas">
            {campos.map(c => {
                const mudar = valor => atualizar({ ...valores, [c.id]: valor });
                const valor = valores[c.id] ?? "";
                const alvo = efeitos && c.tipo==="numero" ? c.id : null;
                const atual = alvo && testes?.ativos.has(alvo) ? testes.final[alvo] : valor;
                if(c.exibir==="calculado") return <div key={c.id}>{c.nome}
                    <ValorRegra campo={alvo}><output>{testes?.final?.[c.id]??0}</output></ValorRegra><small>Calculado pelas regras do sistema</small>
                </div>;
                if (c.formato || c.catalogo?.length) {
                    const opcoes = (c.formato==="entidade"?campos.find(x=>x.id===c.referencia)?.catalogo:c.catalogo)?.map(x=>x.nome) ?? (c.opcoes||"").split(",").map(x=>x.trim()).filter(Boolean);
                    const selecionadas=String(valor).split(" | ").filter(Boolean);
                    const travado=!!salvo?.[c.id] && c.troca==="fixa";
                    return <div className="escolhas-origem" key={c.id}>
                        <b>{c.nome}</b>
                        {c.formato==="multi" ? [...new Set(opcoes)].map(op=><label key={op}>
                            <input type="checkbox" disabled={travado} checked={selecionadas.includes(op)} onChange={e=>mudar((e.target.checked?[...selecionadas,op]:selecionadas.filter(v=>v!==op)).join(" | "))}/>{op}</label>)
                            : <select disabled={travado} aria-label={c.nome} value={valor} onChange={e=>mudar(e.target.value)}>
                                <option value="">Sem escolha</option>{[...new Set(opcoes)].map(op=><option key={op}>{op}</option>)}
                            </select>}
                        {travado && <small> <strong>Escolha permanente</strong></small>}
                        {c.troca==="aprovar" && salvo?.[c.id] && <small>Trocas passam pela <strong>aprovação do mestre</strong>.</small>}
                        {c.catalogo?.filter(o=>selecionadas.includes(o.nome)).map(o=><details key={o.id}>
                            <summary>{o.nome}</summary>
                            {o.capa && <img alt="" width="96" src={o.capa}/>}
                            {[o.descricao,o.tracos,o.habilidades,o.restricoes].filter(Boolean).map((v,i)=><p key={i}>{v}</p>)}
                        </details>)}
                    </div>;
                }
                if (c.exibir==="contador") return <div key={c.id}>{c.nome}<div className="st-acoes">
                    <button type="button" aria-label={"Diminuir "+c.nome} onClick={()=>mudar(String(Number(valor)-1))}>−</button>
                    <ValorRegra campo={alvo}><output>{valor||0}</output></ValorRegra><button type="button" aria-label={"Aumentar "+c.nome} onClick={()=>mudar(String(Number(valor)+1))}>+</button></div></div>;
                if (alvo && testes) return <div key={c.id} className="campo-com-efeito">
                    <label>{c.nome}
                        {c.exibir==="barra" && <progress max={c.maximo||100} value={Number(atual)}/>}
                        <input type="number" value={valor} onChange={e=>mudar(e.target.value)}/>
                    </label>
                    <ValorRegra edicao campo={alvo}/>
                </div>;
                return (
                    <label key={c.id} className={"ms-" + c.tipo}>{c.nome}
                        {c.exibir==="barra" && <progress max={c.maximo||100} value={Number(valor)}/>}
                        {c.tipo === "longo" ? <textarea rows={3} value={valores[c.id] ?? ""} onChange={e => mudar(e.target.value)} />
                            : c.tipo === "marca" ? <input type="checkbox" checked={!!valores[c.id]} onChange={e => mudar(e.target.checked)} />
                            : <input type={c.tipo === "numero" ? "number" : "text"}
                                value={valores[c.id] ?? ""} onChange={e => mudar(e.target.value)} />}
                    </label>
                );
            })}
        </div>
    );
}

export function AbaPersonalizada({ aba, mudar, excluir, instancia, atualizar }) {
    const linhas = instancia?.registros[aba.id] ?? [];
    const salvar = lista => atualizar({ registros: { ...instancia.registros, [aba.id]: lista } });
    if (instancia && !aba.repetir) {
        return <Respostas campos={aba.campos} valores={linhas[0] ?? {}} atualizar={dados => salvar([dados])} />;
    }
    if (instancia) return <>
        {linhas.map((linha, i) => (
            <section className="ms-registro" key={linha.id}>
                <div className="base-titulo">
                    <h3>{aba.nome} · {i + 1}</h3>
                    <button className="ms-remover" aria-label={"Remover registro " + (i + 1)}
                        onClick={() => salvar(linhas.filter(item => item !== linha))}><Icone nome="menos" /></button>
                </div>
                <Respostas campos={aba.campos} valores={linha}
                    atualizar={dados => salvar(linhas.map(item => item === linha ? dados : item))} />
            </section>
        ))}
        <button className="ms-secundario" onClick={() => salvar([...linhas, { id: crypto.randomUUID() }])}>
            <Icone nome="mais" /> Adicionar registro
        </button>
    </>;
    return <>
        <div className="base-titulo">
            <label>Nome da aba
                <input maxLength={30} value={aba.nome} onChange={e => mudar({ nome: e.target.value })} />
            </label>
            <button className="ms-secundario" onClick={excluir}>Excluir aba</button>
        </div>
        <label className="ms-marca">
            <input type="checkbox" checked={aba.repetir} onChange={e => mudar({ repetir: e.target.checked })} />
            Permitir vários registros, como uma lista de magias
        </label>
        <CamposModelo campos={aba.campos} atualizar={campos => mudar({ campos })} />
    </>;
}
