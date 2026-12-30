import Icone from "../../Icone.jsx";
import { useState } from "react";
import SistemaSelecao from "./CCriarCampanha/SistemaSelecao";
import SistemaBase from "./CCriarCampanha/SistemaBase";
import SistemaPersonalizado from "./CCriarCampanha/SistemaPersonalizado";

function CriarCampanha(props) {
    const [baseOuPers, setBaseOuPers] = useState("SistemaSelecao");
    return (
        <>
            {baseOuPers === "SistemaSelecao" && <> <SistemaSelecao setBaseOuPers={setBaseOuPers} />
                <button className="back-to-before" aria-label="Voltar" onClick={() => props.setCsShow("CS")}><Icone nome="voltar" /></button></>}
            {baseOuPers === "SistemaBase" && <> <SistemaBase />
                <button className="back-to-before" aria-label="Voltar" onClick={() => setBaseOuPers("SistemaSelecao")}><Icone nome="voltar" /></button></>}
            {baseOuPers === "SistemaPersonalizado" && <> <SistemaPersonalizado />
                <button className="back-to-before" aria-label="Voltar" onClick={() => setBaseOuPers("SistemaSelecao")}><Icone nome="voltar" /></button></>}
        </>
    )
}


export default CriarCampanha