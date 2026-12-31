import { useContext, useId, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import Icone from "../Icone.jsx";
import { abrirPeloBotao } from "../movimento.js";
import { ContextoTestes } from "./ContextoTestes.js";
import { nomeMaestrias } from "../../services/modelos.js";
import Ajuda from "./Ajuda.jsx";
import ResumoRegra from "./ResumoRegra.jsx";
import "./valorRegra.css";

const numero = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 10 });
function formatar(n, sinal = false) {
    return (sinal && n > 0 ? "+" : "") + numero.format(n);
}

function tom(n) {
    return n > 0 ? "ganho" : n < 0 ? "perda" : "base";
}

export default function ValorRegra({ campo, edicao, children }) {
    const painel = useContext(ContextoTestes);
    const info = painel?.campos.get(campo);
    if (!info || (!info.efeitos.length && (!info.maestria || edicao))) return children ?? null;
    const { base, atual, maestria, efeitos } = info;
    const mudou = atual !== base;
    const equilibrio = !mudou && efeitos.some(e => e.valor !== 0);
    const valor = formatar(atual, maestria);
    return <button type="button" className="valor-regra" data-tom-valor={tom(atual-base)}
        aria-haspopup="dialog" aria-label={info.nome + " · " + valor + (equilibrio ? " · Efeitos se anulam" : "") + " · Ver composição"}
        onClick={e=>painel.detalhar({campo, botao:e.currentTarget})}>
        {mudou && !edicao && <s>{formatar(base, maestria)}</s>}
        {equilibrio && <Icone nome="equilibrio" tamanho={15}/>}
        <span key={valor}>{valor}</span>
    </button>;
}

function Origem({ efeito, sistema }) {
    const regra = !efeito.mesa && sistema.regras.find(r => r.id === efeito.id);
    const visivel = regra && (!regra.par || sistema.modelo.grupos.myMaster.some(t=>t.id===regra.par));
    const marco = !efeito.mesa && sistema.marcos?.find(m => m.id === efeito.id);
    const item = regra?.condicoes.some(c=>c.campo==="equipado");
    const icone = item ? "defesa" : marco ? "nivel" : efeito.aliado ? "jogador" : efeito.mesa ? "mestre" : "regra";
    return <details>
        <summary>
            <Icone nome={icone} tamanho={18}/>
            <span>{efeito.nome || "Efeito da mesa"}</span>
            <b data-tom-valor={tom(efeito.valor)}>{formatar(efeito.valor,true)}</b>
        </summary>
        {efeito.aliado && <p>Este efeito vem de um aliado.</p>}
        {visivel ? <ResumoRegra regra={regra} modelo={sistema.modelo}/> :
            marco ? <p>Benefício de progressão a partir do nível <strong>{marco.nivel}</strong>.</p> :
            <p>{efeito.mesa ? "O mestre aplicou este modificador na campanha. Ele vale enquanto o efeito estiver ativo." :
                "Este efeito vem de uma regra do sistema. A ficha mostra apenas os detalhes disponíveis para você."}</p>}
    </details>;
}

export function DetalhesValor({ info, botao, fechar, sistema }) {
    const janela = useRef(null);
    const titulo = useId();
    useLayoutEffect(() => {
        if (!janela.current.open) abrirPeloBotao(janela.current, botao);
    }, [botao]);
    const { nome, grupo, base, atual, maestria, efeitos } = info;
    return createPortal(<dialog ref={janela} className="conta-valor" aria-labelledby={titulo}
        onClick={e=>{ if (e.target===e.currentTarget) janela.current.close(); }}
        onClose={e=>{
            // O fechamento da ajuda aberta por um termo também passa por este portal.
            if (e.target!==e.currentTarget) return;
            fechar(null);
            botao.focus({preventScroll:true});
        }}>
        <div>
            <header>
                <div><small>{grupo}</small><h2 id={titulo}>{nome}</h2></div>
                <button type="button" aria-label="Fechar composição" onClick={()=>janela.current.close()}>
                    <Icone nome="fechar" tamanho={18}/>
                </button>
            </header>
            <div className="conta-destaque" data-tom-valor={tom(atual-base)}>
                <strong>{formatar(atual,maestria)}</strong>
                <div>{maestria ? "Bônus atual" : "Valor atual"}
                    {maestria && <div><Ajuda tema="Regras" irParaDefinicao
                        nomeAba={nomeMaestrias(sistema.modelo)} texto={base>0?"Treinado":"Não treinado"}/></div>}
                </div>
            </div>
            <div className="conta-linha"><span>Valor de base</span><b>{formatar(base,maestria)}</b></div>
            {efeitos.map((e,i)=><Origem key={i} efeito={e} sistema={sistema}/>)}
            <div className="conta-linha"><b>Total</b><b data-tom-valor={tom(atual-base)}>{formatar(atual,maestria)}</b></div>
            {!efeitos.length ? <p>O valor de base está em uso, sem modificadores visíveis.</p>
                : atual===base && efeitos.some(e=>e.valor!==0) && <p>Os bônus e as penalidades se anulam.</p>}
            {maestria && <p>O bônus de {nome} no teste é <strong>{formatar(atual,true)}</strong>{sistema.mecanica.usar==="bonus" ? ", antes de somar o atributo vinculado" : ""}.</p>}
        </div>
    </dialog>, document.body);
}
