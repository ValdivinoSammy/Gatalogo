import Ajuda from "./Ajuda.jsx";
import { nomeMaestrias } from "../../services/modelos.js";
import { resumoRegra } from "./motor.js";
import "./resumoRegra.css";

export default function ResumoRegra({ regra, modelo }) {
    return <div className="resumo-regra" role="group" aria-label="Resumo da regra">
        {resumoRegra(regra, modelo).map((linha, i) => (
            <p key={i}>{linha.map(({texto, tom}, j) => tom==="treino"
                ? <Ajuda key={j} tema="Regras" nomeAba={nomeMaestrias(modelo)} texto={texto} irParaDefinicao/>
                : tom==="atual" || tom==="base"
                ? <Ajuda key={j} tema="condicoes" termo passo="atual" texto={texto}/>
                : tom
                ? <strong key={j} data-destaque={tom}>{texto}</strong>
                : texto
            )}</p>
        ))}
    </div>;
}
