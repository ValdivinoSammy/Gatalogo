import Icone from "../../Icone.jsx";
import i from "../../../assets/avatar.svg";
import Campanhas from "./CMinhasCampanhas/Campanhas";

function MinhasCampanhas(props) {
    let descri = "Descrição que estou sem criatividade para escrever agora, mas tá ai";
    return (
        <>
            <div className="container-campanha">
                <ul className="wall-list">
                    <Campanhas infosCampanha={[i, "Sparxie", "Hexatombe", descri]} />
                </ul>
            </div>
            <button className="back-to-before" aria-label="Voltar" onClick={()=> props.setCsShow("CS")}><Icone nome="voltar" /></button>
        </>
    )
}


export default MinhasCampanhas