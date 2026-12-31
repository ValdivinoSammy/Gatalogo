import { useState } from "react";
import { nomeMaestrias } from "../../services/modelos.js";
import { criteriosValidos } from "./motor.js";
import { simularPares } from "./simularPares.js";
import "./pares.css";

const formatar = new Intl.NumberFormat("pt-BR",{signDisplay:"exceptZero",maximumFractionDigits:10});

export default function PreviaPares({ modelo, regra }) {
    const [aberta, abrir] = useState(false);
    const [entradas, definir] = useState({});
    const outra = modelo.grupos.myMaster.find(t=>t.id===regra.par);
    if (!outra || !criteriosValidos(regra)) return null;
    const titulos = [modelo.grupos.myMaster[0].nome, outra.nome];
    const sim = aberta && simularPares(modelo, regra, entradas);
    const modificar = (id,valor)=>definir(prev=>({...prev,[id]:valor}));
    const aliado = regra.destino==="aliados";
    return <details className="pares-previa" onToggle={e=>abrir(e.currentTarget.open)}>
        <summary>Prévia da comparação</summary>
        {aberta && !sim.linhas.length && <p className="pares-conteudo">Escolha um par disponível para ver a prévia.</p>}
        {aberta && sim.linhas.length>0 && <div className="pares-conteudo">
            <p>Altere os bônus de base para ver o resultado desta regra. Os valores são ilustrativos e não são salvos.
                {sim.linhas.some(l=>l.lados.some(x=>x.comEfeito)) && <> Em <strong>Efeitos</strong>, informe os ajustes que já existem antes desta regra.</>}
                {sim.origem && <> Simulando <strong>{sim.origem.valor}</strong>.</>}
                {aliado && <> Os valores em destaque são os ajustes enviados aos aliados.</>}</p>
            {sim.extras.length>0 && <div className="st-grade">
                {sim.extras.map(({id,nome,valor,tipo})=><label key={id}>
                    {tipo==="checkbox" ? <><input type="checkbox" checked={valor}
                        onChange={e=>modificar(id,e.target.checked)}/> {nome}</> :
                        <>{nome}<input type={tipo} step="any" value={valor} onChange={e=>modificar(id,e.target.value)}/></>}
                </label>)}
            </div>}
            <div className="pares-total">
                <strong role="status">{!sim.liberado ? "Condições gerais não atendidas. Todos os pares estão bloqueados." :
                    sim.linhas.length===1 ? (sim.linhas[0].passou ? "O par atende ao critério" : "O par não atende ao critério") :
                    sim.linhas.filter(l=>l.passou).length+" de "+sim.linhas.length+" pares atendem ao critério"}</strong>
                <button type="button" className="ms-secundario" onClick={()=>definir({})}>Restaurar exemplos</button>
            </div>
            {!regra.acoes.length && <p>Adicione uma ação para ver quanto cada lado recebe.</p>}
            <div className="pares-lista">
                <div className="pares-linha pares-topo"><b>{nomeMaestrias(modelo)}</b>
                    {titulos.map((t,i)=><b key={i}>{t}</b>)}<b>Resultado</b>
                </div>
                {sim.linhas.map(({nome,lados,passou})=><div key={lados[0].id} className="pares-linha">
                    <b>{nome}</b>
                    {lados.map((l,i)=>{
                        const rotulo = l.nome+" de "+titulos[i];
                        return <div className="pares-lado" key={l.id}>
                            <small>{titulos[i]}</small>
                            <div className="pares-numeros">
                                <input type="number" aria-label={"Base de "+rotulo} value={l.valor} step="any"
                                    onChange={e=>modificar(l.id,e.target.value)}/>
                                {l.comEfeito && <label>Efeitos<input type="number" aria-label={"Efeitos de "+rotulo} step="any"
                                    value={l.efeito} onChange={e=>modificar("efeito:"+l.id,e.target.value)}/></label>}
                                {(l.delta!==0 || l.comEfeito) && <output data-sinal={Math.sign(l.delta)}>
                                    {aliado ? "Ajuste " : "→ "}{formatar.format(aliado ? l.delta : l.atual+l.delta)}
                                </output>}
                            </div>
                        </div>;
                    })}
                    <span data-ok={passou}>{!sim.liberado ? "Bloqueado" : passou ? "Atende" :
                        lados.every(l=>!l.passou) ? "Nenhum atende" : titulos[lados[0].passou?1:0]+" não atende"}</span>
                </div>)}
            </div>
        </div>}
    </details>;
}
