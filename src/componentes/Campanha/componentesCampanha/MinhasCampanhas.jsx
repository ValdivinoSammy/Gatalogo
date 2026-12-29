import i from "../../../assets/iconSparxie.jfif";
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
            <button className="back-to-before" onClick={()=> props.setCsShow("CS")}>↩</button>
        </>
    )
}


export default MinhasCampanhas