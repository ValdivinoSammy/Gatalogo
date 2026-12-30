import { ContextoTestes } from "./ContextoTestes.js";
import Ajuda from "./Ajuda.jsx";
import { obterCliente } from "../../services/auth.js";
import { resultado as consultar } from "../../services/banco.js";
import { useState } from "react";
import { ativo, atributoDoTeste, calcular, camposRegra, pontuar, teste } from "./motor.js";
import Resultado from "../Campanha/Dados/Resultado.jsx";
import { rolar } from "../Campanha/Dados/rolagens.js";
import "../Campanha/Dados/dados.css";

function simulacao(dados) {
    return dados.map(d=>1+Math.floor(Math.random()*d));
}
export function Testes(props) {
    if (!props.sistema || !props.instancia) return props.children;
    return <Painel {...props}/>;
}

function Painel({ children, sistema, instancia, sala, personagem, atualizar, simular, vincular, editando, salvando }) {
    const [resultado, mostrar] = useState(null);
    const [erro, avisar] = useState("");
    const [falha, indicar] = useState(null);
    const [ocupado, bloquear] = useState(false);
    const campos = camposRegra(sistema.modelo);
    const { efeitos,final } = calcular(sistema,instancia);
    const atributos = ativo(sistema.modelo,"atributos") ? instancia.grupos.atributos[0].valores : [];
    const pericias = ativo(sistema.modelo,"dados") && ativo(sistema.modelo,"myMaster") ? instancia.grupos.myMaster[0].valores : [];
    async function jogar(p) {
        avisar("");
        indicar(null);
        bloquear(true);
        try {
            const { dados, bonus, pontos } = teste(sistema,instancia,p.id);
            const valores = sala ? (await rolar(sala,personagem,dados,bonus,null)).valores : simulacao(dados);
            const total = valores.reduce((a,b)=>a+b,bonus);
            const valor = pontuar({valores,bonus},sistema.mecanica,pontos);
            const placar = sistema.mecanica.modo==="abaixo" ? valor ? "Sucesso" : "Falha" : valor;
            mostrar({dados,bonus,valores,total,nome:p.nome+" · "+placar});
        } catch(e) { indicar({ id: p.id, mensagem: e.message }); } finally { bloquear(false); }
    }
    async function usar(r) {
        bloquear(true); avisar("");
        try {
            if (sala) {
                await consultar(obterCliente().rpc("usar_regra",{sala,ficha:personagem,regra:r.id,revisao:instancia.versao}));
                await atualizar();
            } else {
                const valores = calcular({...sistema,regras:[r]},instancia,"uso");
                if (!valores.efeitos.length) throw Error("Requisitos não atendidos.");
                const grupos = structuredClone(instancia.grupos);
                const respostas = {...instancia.respostas};
                const barras = grupos.status[0].valores;
                for (const {alvo} of valores.efeitos) {
                    const n = valores.final[alvo];
                    if (Object.hasOwn(barras,alvo)) {
                        if (n<0) throw Error("Recurso insuficiente.");
                        barras[alvo]=n;
                    } else {
                        const a=grupos.atributos[0].valores.find(x=>x.id===alvo);
                        const p=grupos.myMaster[0].valores.find(x=>x.id===alvo);
                        if (a) a.valor=Math.max(0,Math.min(n,grupos.atributos[0].regras.maxAtributo??Infinity));
                        else if (p) p.bonus=n;
                        else respostas[alvo]=String(n);
                    }
                }
                for(const k of Object.keys(barras)) if(Object.hasOwn(barras,k+"MAX")) barras[k]=Math.min(barras[k],barras[k+"MAX"]);
                simular({grupos,respostas});
            }
        } catch(e) { avisar(e.message); }
        finally { bloquear(false); }
    }
    function controle(p) {
        if (!pericias.includes(p)) return null;
        const atributo = atributoDoTeste(sistema, instancia, p.id);
        const iniciativa = sala && sistema.mecanica.combate && p.id === sistema.mecanica.iniciativa;
        return {
            erro: falha?.id === p.id ? falha.mensagem : null,
            atributo, atributos, ocupado: ocupado || salvando,
            escolher: !sistema.vinculos[p.id] && vincular
                ? id => vincular({ ...instancia.vinculos, [p.id]: id }) : null,
            jogar: iniciativa || editando ? null : () => jogar(p),
            iniciativa,
        };
    }

    const ajuda = <Ajuda tema="testes" texto="Como rolar?"/>;
    return <ContextoTestes.Provider value={{ controle, ajuda, editando }}>
        {children}
        <div className="st-pilha">
            {(atualizar || simular) && sistema.regras.filter(r=>r.evento==="uso").map(r=>
                <button key={r.id} disabled={ocupado} onClick={()=>usar(r)}>Usar · {r.nome}</button>)}
            {efeitos.map((e,i)=><p key={i}>{e.nome} · {campos[e.alvo]} {e.valor>0?"+":""}{e.valor} · Final {final[e.alvo]}</p>)}
            {erro && <p role="alert">{erro}</p>}
            {resultado && <Resultado resultado={resultado} fechar={()=>mostrar(null)}/>}
        </div>
    </ContextoTestes.Provider>;
}
