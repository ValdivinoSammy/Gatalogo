import { useId, useRef, useState } from "react";
import { createPortal, flushSync } from "react-dom";
import { abrirPeloBotao } from "../movimento.js";
import Icone from "../Icone.jsx";
import { guias } from "./guias.js";
import { pontuar } from "./motor.js";
import "./ajuda.css";

function Conta({ mecanica: m }) {
    const n = m.usar === "dados" ? 3 : m.quantidade;
    if (!Number.isInteger(n) || n < 1 || n > 1000) return <p>Escolha entre 1 e 1000 dados para ver um exemplo.</p>;
    const bonus = m.usar === "bonus" ? 5 : 2;
    const valores = Array.from({length:n}, (_,i)=>[2, m.dado - 1, 1][i%3]);
    const total = valores.reduce((a,b)=>a+b,0);
    const sucessos = valores.filter(v=>v >= (m.limiar??4)).length;
    const valor = pontuar({valores,bonus},m,3);
    const conta = {
        soma: "Soma dos dados ("+total+") + "+bonus+" = "+valor,
        maior: "Maior dado ("+Math.max(...valores)+") + "+bonus+" = "+valor,
        sucessos: "Dados com "+(m.limiar??4)+" ou mais ("+sucessos+") + "+bonus+" = "+valor,
        abaixo: total+" + "+bonus+" = "+(total+bonus)+". "+(valor?"Ficou abaixo de 3. Sucesso!":"Não ficou abaixo de 3. Falha."),
    };
    return <>
        <p>Imagine um atributo de 3 pontos e uma tarefa com bônus de +2. {m.usar==="dados" ? "Os 3 pontos viram 3 dados." :
            m.usar==="bonus" ? "A soma dá +5." : "Só o bônus de +2 entra na soma."}</p>
        <p>Em uma rolagem de {n}D{m.dado}, {n<=8 ? "imagine estes valores — "+valores.join(", ")+".":"vamos repetir a sequência "+valores.slice(0,3).join(", ")+" até completar os dados."}</p>
        <strong>{conta[m.modo]}</strong>
    </>;
}

export default function Ajuda({ tema, mecanica, irParaDefinicao = false, termo = false, passo, nomeAba="Maestrias", texto = "Como funciona?" }) {
    const id = useId();
    const janela = useRef(null);
    const botao = useRef(null);
    const corpo = useRef(null);
    const definicao = useRef(null);
    const guia = guias[tema];
    const inline = termo || irParaDefinicao;
    const [montado, montar] = useState(!inline);
    const destino = guia.passos.find(([, , chave])=>passo && passo===chave);
    const tituloAjuda = irParaDefinicao ? guia.definicao.titulo : destino?.[0] ?? guia.titulo;
    const adaptar = frase => frase.replace(/Minhas maestrias|Maestrias/g, trecho => nomeAba==="Maestrias" ? trecho : nomeAba);
    // Os destaques vêm do guia. Os nomes personalizados entram como texto simples.
    const destacar = frase => frase.split("**").map((parte,i) =>
        i % 2 ? <strong key={i}>{adaptar(parte)}</strong> : adaptar(parte)
    );
    const [continua, indicar] = useState(false);
    function conferirLeitura() {
        const el = corpo.current;
        indicar(el.scrollHeight - el.scrollTop - el.clientHeight > 4);
    }
    function abrir() {
        // Há termos repetidos nas listas. Só monte a ajuda do termo que foi aberto.
        if (!montado) flushSync(()=>montar(true));
        abrirPeloBotao(janela.current, botao.current);
        const alvo = definicao.current;
        corpo.current.scrollTop = alvo ? alvo.offsetTop - 12 : 0;
        conferirLeitura();
        (alvo || corpo.current).focus({preventScroll:true});
    }
    function avancar() {
        corpo.current.scrollBy({top: corpo.current.clientHeight * .8, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
    }
    function fechar() {
        janela.current.close();
    }
    return <>
        {inline ? (
            <button type="button" className="guia-termo" ref={botao} aria-haspopup="dialog"
                aria-label={texto+" — "+adaptar(tituloAjuda)} onClick={abrir}>{texto}</button>
        ) : <button type="button" className="guia-abrir" ref={botao} aria-haspopup="dialog"
            aria-label={texto+" — "+adaptar(guia.titulo)} onClick={abrir}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="12" cy="12" r="9.5"/><path d="M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3h.01"/>
            </svg>{texto}
        </button>}
        {montado && createPortal(<dialog className="guia" ref={janela} aria-labelledby={id}
            onClose={()=>{ botao.current?.focus({preventScroll:true}); if(inline) montar(false); }}
            onClick={e=>{if(e.target===e.currentTarget) fechar();}}>
            <header>
                <div><small>Guia do Gatálogo</small><h2 id={id}>{adaptar(guia.titulo)}</h2></div>
                <button type="button" aria-label="Fechar ajuda" onClick={fechar}><Icone nome="fechar"/></button>
            </header>
            <div className="guia-corpo" onScroll={conferirLeitura} ref={corpo} tabIndex={0} role="region" aria-label="Explicação passo a passo">
                <p>{destacar(guia.resumo)}</p>
                <ol>{guia.passos.map(([titulo, explicacao, chave])=><li key={titulo}
                    {...(passo && chave===passo ? {ref:definicao, tabIndex:-1, className:"guia-alvo"} : {})}>
                    <h3>{adaptar(titulo)}</h3><p>{destacar(explicacao)}</p>
                </li>)}</ol>
                <aside><h3>{mecanica ? "Exemplo com as opções que você escolheu" : "Na prática"}</h3>
                    {mecanica ? <Conta mecanica={mecanica}/> : <p>{destacar(guia.exemplo)}</p>}
                </aside>
                {guia.definicao && <aside ref={irParaDefinicao ? definicao : null} tabIndex={-1} className="guia-definicao"
                    aria-labelledby={id+"-termo"} aria-describedby={id+"-conceito"}>
                    <h3 id={id+"-termo"}>{guia.definicao.titulo}</h3>
                    <p id={id+"-conceito"}>{destacar(guia.definicao.texto)}</p>
                    <p>{destacar(guia.definicao.exemplo)}</p>
                </aside>}
                {guia.outroExemplo && <aside className="guia-dica">
                    <h3>{guia.outroExemplo.titulo}</h3>
                    {guia.outroExemplo.passos.map(texto=><p key={texto}>{destacar(texto)}</p>)}
                </aside>}
                {guia.dica && <p className="guia-dica">{destacar(guia.dica)}</p>}
            </div>
            <footer>
                {continua && <button className="guia-mais" type="button" onClick={avancar}>Ler mais ↓</button>}
                <button type="button" onClick={fechar}>Entendi</button>
            </footer>
        </dialog>,document.body)}
    </>;
}
