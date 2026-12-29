import { useContext, useState } from "react";
import { FichaContext } from "../../../../contexts/FichaContext.jsx";
import Atributos from "./sobreAtributos/Atributos.jsx";
import Maestrias from "./sobreStatuseMaestria/Maestrias.jsx";
import MaestriasView from "./sobreStatuseMaestria/MaestriasView.jsx";
import Inventario from "./sobreInventario/Inventario.jsx";
import Status from "./sobreStatuseMaestria/Status.jsx";

function FGeral(props) {
    const [wOption, setwOption] = useState("Atributos");

    const {fichaEmEdicao, pesoTotal, numberItens, setnumberItens, seteditAtributos, salvarFichaAtual, salvando, erroSalvar} = useContext(FichaContext);

    const [favorita, setFavorita] = useState(Boolean(fichaEmEdicao?.favoritar));

    return (
        <div className="ficha-geral">
            <div className="sessao-options fs-0">
                <h1 className="borda-left">Ficha de Personagem</h1>
                <ul className="options">
                    <li onClick={e => setwOption(e.target.textContent)} className={wOption === "Atributos" ? "selecionado" : ""}>Atributos</li>
                    <li onClick={e => setwOption(e.target.textContent)} className={wOption === "Maestrias" ? "selecionado" : ""}>Maestrias</li>
                    <li onClick={e => setwOption(e.target.textContent)} className={wOption === "Inventário" ? "selecionado" : ""}>Inventário</li>
                </ul>
            </div>
            <div className="sessao-conteudo fs-0">
                <div className="d-f gap-20 borda-left">
                    <h2 className="sub-t">{wOption}</h2>
                    {wOption === "Atributos" &&<button onClick={() => { seteditAtributos(true) }} className="btn-mais-maestria">🖊</button>}
                    {wOption === "Inventário" &&<><div className="d-f gap"><button onClick={()=>{if(numberItens === 0)return;  setnumberItens(numberItens - 1)}} className="fs-0 btn-mais-maestria">➖</button><button onClick={()=> setnumberItens(numberItens + 1)} className="fs-0 btn-mais-maestria">➕</button></div>
                    <p className="no-m">{`Peso Total (${pesoTotal()})`}</p></>}
                </div>
                {wOption === "Atributos" && <Atributos wOption={wOption} modoEdicao={props.modoEdicao}/>}
                {wOption === "Maestrias" && <MaestriasView />}
                {wOption === "Inventário" && <Inventario />}
            </div>
            <div className="sessao-status-maestrias">
                <Maestrias />
                <Status />
            </div>
            <div className="save-ficha fs-0">
                <label className="check-line">
                    <input id="favoritar" type="checkbox" name="Favoritar" checked={favorita} onChange={e => setFavorita(e.target.checked)} /><small className="color-visible" >Favoritar Ficha</small>
                </label>
                {erroSalvar && <p role="alert">{erroSalvar}</p>}
                <button disabled={salvando} onClick={async ()=>{const salvou = await salvarFichaAtual(favorita); if(salvou){props.setFichaShow("FichaGerenciamento")}}}>Salvar Ficha</button>
            </div>

        </div>
    )
}

export default FGeral