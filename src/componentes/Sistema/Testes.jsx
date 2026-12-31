import { DetalhesValor } from "./ValorRegra.jsx";
import { valoresDaFicha } from "./valoresFicha.js";
import { nomeMaestrias } from "../../services/modelos.js";
import { ContextoTestes } from "./ContextoTestes.js";
import Ajuda from "./Ajuda.jsx";
import { obterCliente } from "../../services/auth.js";
import { resultado as consultar } from "../../services/banco.js";
import { useState } from "react";
import { ativo, atributoDoTeste, calcular, pontuar, teste } from "./motor.js";
import Resultado from "../Campanha/Dados/Resultado.jsx";

import "../Campanha/Dados/dados.css";

function simulacao(dados) {
    return dados.map(d=>1+Math.floor(Math.random()*d));
}
export function Testes(props) {
    if (!props.sistema || !props.instancia) return props.children;
    return <Painel {...props}/>;
}

function Painel({ children, sistema, instancia, sala, personagem, atualizar, simular, vincular, editando, salvando, salvo, recolhido }) {
    const [resultado, mostrar] = useState(null);
    const [erro, avisar] = useState("");
    const [falha, indicar] = useState(null);
    const [ocupado, bloquear] = useState(false);
    const [detalhe, detalhar] = useState(null);
    const efeitosExternos = salvo?.efeitosMesa?.filter(e=>e.mesa || e.aliado);
    const calculo = calcular(sistema, efeitosExternos ? {...instancia, efeitosExternos} : instancia);
    const { efeitos, final } = calculo;
    const campos = valoresDaFicha(sistema.modelo, instancia, calculo);
    const ativos = new Set(efeitos.map(e=>e.alvo));
    const statusPrincipal = instancia.grupos.status[0].valores;
    const marcos = efeitos.filter(e=>e.alvo.startsWith("marco:"));
    const usos = (atualizar || simular) ? sistema.regras.filter(r=>r.evento==="uso") : [];
    const atributos = ativo(sistema.modelo,"atributos") ? instancia.grupos.atributos[0].valores : [];
    const pericias = ativo(sistema.modelo,"dados") && ativo(sistema.modelo,"myMaster") ? instancia.grupos.myMaster.flatMap(t=>t.valores) : [];
    async function jogar(p) {
        avisar("");
        indicar(null);
        bloquear(true);
        try {
            const { dados, bonus, pontos, valores = simulacao(dados) } = sala
                ? await consultar(obterCliente().rpc("testar_maestria", {
                    sala, personagem, pericia:p.id,
                    escolha:atributoDoTeste(sistema, instancia, p.id)?.id ?? null,
                }))
                : teste(sistema,instancia,p.id);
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
                const valores = calcular({...sistema,regras:sistema.regras.filter(x=>x.evento==="passivo"||x===r)},instancia,"uso");
                if (!valores.efeitos.length) throw Error("Requisitos não atendidos.");
                const grupos = structuredClone(instancia.grupos);
                const respostas = {...instancia.respostas};
                const status = grupos.status[0];
                const barras = grupos.status[0].valores;
                for (const {alvo} of valores.efeitos) {
                    const n = valores.final[alvo];
                    if (Object.hasOwn(barras,alvo)) {
                        if (n<0) throw Error("Recurso insuficiente.");
                        barras[alvo]=n;
                    } else {
                        const a=grupos.atributos.flatMap(t=>t.valores).find(x=>x.id===alvo);
                        const p=grupos.myMaster.flatMap(t=>t.valores).find(x=>x.id===alvo);
                        if (a) a.valor=Math.max(0,Math.min(n,grupos.atributos[0].regras.maxAtributo??Infinity));
                        else if (p) p.bonus=n;
                        else if (status.regras.campos?.some(c=>c.id===alvo)) status.respostas = {...status.respostas,[alvo]:String(n)};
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
        const iniciativa = sala && sistema.mecanica.combate && !sistema.mecanica.soRodadas && p.id === sistema.mecanica.iniciativa;
        return {
            erro: falha?.id === p.id ? falha.mensagem : null,
            atributo, atributos, ocupado: ocupado || salvando,
            escolher: !sistema.vinculos[p.id] && vincular
                ? id => vincular({ ...instancia.vinculos, [p.id]: id }) : null,
            jogar: iniciativa || editando ? null : () => jogar(p),
            iniciativa,
        };
    }

    const ajuda = <Ajuda nomeAba={nomeMaestrias(sistema.modelo)} tema="testes" texto="Como rolar?"/>;
    return <ContextoTestes.Provider value={{ controle, ajuda, editando, final, campos, ativos, detalhar, status:statusPrincipal }}>
        {children}
        {detalhe && campos.has(detalhe.campo) && <DetalhesValor botao={detalhe.botao} fechar={detalhar}
            info={campos.get(detalhe.campo)} sistema={sistema}/>}
        {!recolhido && (usos.length>0 || marcos.length>0 || erro || resultado) && <div className="st-pilha">
            {usos.map(r=>
                <button key={r.id} disabled={ocupado} onClick={()=>usar(r)}>Usar · {r.nome}</button>)}
            {marcos.length>0 && <details><summary>Benefícios de progressão</summary>
                {marcos.map((e,i)=><p key={i}>{e.nome}</p>)}</details>}
            {erro && <p role="alert">{erro}</p>}
            {resultado && <Resultado resultado={resultado} fechar={()=>mostrar(null)}/>}
        </div>}
    </ContextoTestes.Provider>;
}
