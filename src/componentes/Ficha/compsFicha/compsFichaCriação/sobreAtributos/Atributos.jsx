import { useContext } from "react";
import { FichaContext } from "../../../../../contexts/FichaContext.jsx";
import "./editAtributos.css";

function Atributos(props) {
    const {numberAtributos, setNumberAtributos, editAtributos, seteditAtributos, atributos, setAtributos} = useContext(FichaContext);


    function saveAtributos(n) {
        const newAtributes = [];
        let h = 0;
        for (let i = 0; i < n; i++) {
            newAtributes.push({nome: document.getElementsByClassName("ipt-att-get")[h].value, 
                               valor: document.getElementsByClassName("ipt-att-get")[(h + 1)].value});
            h = h + 2;
        }
        setAtributos(newAtributes);
        seteditAtributos(false);
    }


    return (
        <>
            {editAtributos && <>
                <div className="doc-out" onClick={() => seteditAtributos(false)}>
                </div>
                <div className="card-edit-status">
                    {!props.modoEdicao && ( <div className="d-f gap-20 line-att-edit"><p className="p-status fs-0">Quantidade de Atributos: </p><input type="number" min={3} max={9} value={numberAtributos} onChange={e => setNumberAtributos(Number(e.target.value))} className="slct-att f1" /></div> )}
                    <div className="edit-att-roll rolagem f1">
                        {atributos.map((atributo, index) => {
                            return (
                                <div className="line-att-edit d-f gap-20" key={index}>
                                    <p className="p-status fs-0">{`atributo`} : </p>
                                    <input className="input-edit-status f1 ipt-att-get" type="text" maxLength={25} defaultValue={atributo.nome} />
                                    <input className="input-edit-status fs-0 ipt-att-get" type="number" defaultValue={atributo.valor} />
                                </div>
                            )
                        })}
                    </div>
                    <button className="fs-0" onClick={() => saveAtributos(numberAtributos)}>Salvar</button>
                </div>
            </>}
            <div className="atributos-box">
                {atributos.map((atributo, index) => {
                return (
                    <div className="card-atributo" key={index}>
                        <div className="card-atributo-superior">
                            <p className="no-m">{atributo.nome}</p>
                        </div>
                        <div className="atributos masterView-ajust"><p className="no-m">{atributo.valor}</p></div>
                    </div>
                )})}
            </div>
        </>
    )
}

export default Atributos