import FotosAndInfos from "./compsFichaCriação/FotoAndInfos.jsx";
import FGeral from "./compsFichaCriação/FichaGeral.jsx";

function FichaCriacao(props) {
    

    return (
        <>
            <div className="ficha-card-create">
                <FotosAndInfos />
                <FGeral setFichaShow={props.setFichaShow} modoEdicao={props.modoEdicao} />
            </div>
            <button className="back-to-before" onClick={() => props.setFichaShow("FichaGerenciamento")}>↩</button>
        </>
    )
}





export default FichaCriacao