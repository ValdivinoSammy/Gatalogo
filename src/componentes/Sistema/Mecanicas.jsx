import { camposRegra, metodos } from "./motor.js";

const gatilhos = { passivo:"Efeito contínuo", inicio:"Início do combate", rodada:"Início da rodada", turno:"Início do turno",
    fimTurno:"Fim do turno", fim:"Fim do combate", uso:"Ao usar" };

export default function Mecanicas({ item }) {
    const m=item.mecanica;
    const campos={ ...camposRegra(item.modelo), "vida%":"Vida (%)" };
    const pericias=item.modelo.grupos.myMaster[0].valores;
    return <>
        <h3>Mecânicas</h3>
        <p>{m.usar==="dados"?"Atributo × ":m.quantidade}D{m.dado}{m.usar==="bonus"?" + atributo":""} + bônus · {metodos[m.modo]}
            {m.modo==="sucessos" && " a partir de "+(m.limiar??4)}</p>
        {item.modelo.ativos.includes("myMaster") && pericias.length>0 && <details>
            <summary>Vínculos das maestrias</summary>
            {pericias.map(p=><p key={p.id}>{p.nome} · {campos[item.vinculos[p.id]]??"Escolha do jogador"}</p>)}
        </details>}
        <p>{m.combate ? m.iniciativa ? "Iniciativa por "+campos[m.iniciativa] : "Turnos manuais" : "Sem combate"}</p>
        {item.regras.map(r=><details key={r.id}>
            <summary>{r.nome}</summary>
            <p>{gatilhos[r.evento]}</p>
            {!!r.condicoes.length && <p>Se {r.condicoes.map(c=>c.campo==="equipado" ? c.item+" equipado" :
                [campos[c.campo],c.op,c.valor].join(" ")).join(r.ou?" ou ":" e ")}</p>}
            {r.acoes.map(a=><p key={a.id}>{campos[a.alvo]} {a.valor>=0?"+":""}{a.valor}{a.fonte?" × "+campos[a.fonte]:""}</p>)}
        </details>)}
    </>;
}
