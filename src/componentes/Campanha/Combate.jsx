import Ajuda from "../Sistema/Ajuda.jsx";
import Ordem from "./Ordem.jsx";
import { useState } from "react";
import Resultado from "./Dados/Resultado.jsx";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";
import { ativo } from "../Sistema/motor.js";
import "../Sistema/estudio.css";

export default function Combate({ sala, config, mesa, mestre, atualizar }) {
    const [erro, avisar] = useState("");
    const [ocupado, bloquear] = useState(false);
    const [dado, mostrar] = useState(null);
    const [escolhas, definir] = useState({});
    const c = config.combate;
    const m = config.parametros.mecanica;
    const iniciada = c.rodada>0;
    const candidatos = mesa.filter(f=>f.dados.grupos && (mestre || f.minha) && !c.lista.some(i=>i.id===f.id));
    const atributos = ativo(config.modelo,"atributos") ? config.modelo.grupos.atributos[0].valores : [];
    function atributoDe(id) {
        const salvo = mesa.find(f => f.id === id)?.dados.vinculos?.[m.iniciativa];
        return escolhas[id] ?? atributos.find(a => a.id === salvo)?.id ?? atributos[0]?.id;
    }
    async function comando(nome, alvo=null, dados=null) {
        avisar(""); bloquear(true);
        try {
            const banco = obterCliente();
            if (nome==="atualizar") {
                await resultado(banco.rpc("campanha_sistema",{titulo:"",descricao:"",obra:config.origem,atualizar:sala}));
            } else {
                const res = await resultado(banco.rpc("controlar_combate",{
                    sala,comando:nome,alvo,revisao:c.revisao,atributo:nome==="rolar" ? atributoDe(alvo)??null : dados ? JSON.stringify(dados) : null,
                }));
                if (nome==="rolar") mostrar(res);
            }
            await atualizar();
            return true;
        } catch(e) { avisar(e.message); }
        finally { bloquear(false); }
    }
    return <div className="cp-painel st-pilha">
        <div className="st-acoes"><b>{config.sistema} · v0.{config.edicao}</b>
            {mestre && config.nova>config.edicao && <button disabled={ocupado} onClick={()=>comando("atualizar")}>Aplicar v0.{config.nova}</button>}
        </div>
        {config.parametros.capitulos.map(cap=><details key={cap.id}>
            <summary>{cap.titulo}</summary><p style={{whiteSpace:"pre-wrap"}}>{cap.texto}</p>
            {cap.exemplo && <blockquote>{cap.exemplo}</blockquote>}
        </details>)}
        {m.combate && <details open={iniciada || undefined}>
            <summary>{iniciada?"Rodada "+c.rodada+(c.turno&&!m.soRodadas?" · Turno "+c.turno:""):"Painel de combate"}</summary>
            <fieldset disabled={ocupado} className="st-pilha">
                {!m.soRodadas && <small>Entenda a <Ajuda termo tema="Combate" passo="iniciativa" texto="iniciativa"/> e a ordem dos turnos.</small>}
                {!m.soRodadas && <Ordem {...{mestre,c,m,mesa,comando}}/>}
                {iniciada && !mestre && m.finalizar && c.minhaVez && <button data-tom="sucesso" onClick={()=>comando("avancar")}>Finalizar meu turno</button>}
                {!iniciada && !m.soRodadas && m.iniciativa && candidatos.map(f=><div key={f.id} className="st-acoes">
                    {m.iniciativa!=="livre" && !atributos.some(a=>a.id===m.iniciativa) && !config.parametros.vinculos[m.iniciativa] && atributos.length>0 && !(mestre && f.minha) &&
                        <select aria-label="Atributo para iniciativa" value={atributoDe(f.id)} onChange={e=>definir({...escolhas,[f.id]:e.target.value})}>
                            {atributos.map(a=><option key={a.id} value={a.id}>{a.nome}</option>)}
                        </select>}
                    <button onClick={()=>comando("rolar",f.id)}>Rolar iniciativa · {f.dados.personagemInfos.nome || "Personagem"}</button>
                </div>)}
                {mestre && <div className="st-acoes">
                    {iniciada ? <>
                        <button disabled={!c.desfazer} onClick={()=>comando("voltar")}>Desfazer avanço</button>
                        {!m.soRodadas && c.lista.length>0 && <button onClick={()=>comando("avancar")}>Próximo turno</button>}
                        {!c.lista.length && <button onClick={()=>comando("proxima")}>Próxima rodada</button>}
                        <button data-tom="perigo" onClick={()=>comando("encerrar")}>Encerrar combate</button>
                    </> : <>
                        <button onClick={()=>comando("iniciar")}>Iniciar combate</button>
                        {c.lista.length>0 && <button onClick={()=>comando("limpar")}>Limpar iniciativas</button>}
                    </>}
                </div>}
            </fieldset>
        </details>}
        {dado && <Resultado resultado={dado} fechar={()=>mostrar(null)}/>}
        {erro && <p role="alert">{erro}</p>}
    </div>;
}
