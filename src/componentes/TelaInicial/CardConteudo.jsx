import { useContext } from "react";
import { MenuContext } from "../../contexts/MenuContext";

function CardConteudo(props) {
    const { setConteudoAtual, setselectedAtual } = useContext(MenuContext);

    function mudeSelected(CA) {
        let SA = "";
        if (CA === "Inicio") SA = "Inicio";
        else if (CA === "Fichas" || CA === "Campanhas") SA = "RPG";
        else if (CA === "Sistema") SA = "Ferramentas";
        setselectedAtual(SA);
    }

    return (
        <div className={`cards-conteudo ${props.conteudo}BG`} >
            <div className="card-infos">
                <div className="name-conteudo">
                    {/* <img className="icon-conteudo" /> */}
                    <div >
                        <h3 className="no-m fs-menor">{props.h3}</h3>
                        <h2 className="no-m">{props.h2}</h2>
                    </div>
                </div>
                <div className="sobre-conteudo rolagem">
                    <p className="no-m p-fs">{props.descrição}</p>
                </div>
                <div className="btn-conteudo">
                    <button onClick={() => { setConteudoAtual(props.conteudo); mudeSelected(props.conteudo) }} className="edit-btn">{props.btn}  →</button>
                </div>
            </div>
        </div>
    )
}

export default CardConteudo