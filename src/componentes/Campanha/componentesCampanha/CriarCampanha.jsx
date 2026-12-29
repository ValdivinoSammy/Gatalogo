import { useState } from "react";
import SistemaSelecao from "./CCriarCampanha/SistemaSelecao";
import SistemaBase from "./CCriarCampanha/SistemaBase";
import SistemaPersonalizado from "./CCriarCampanha/SistemaPersonalizado";

function CriarCampanha(props) {
    const [baseOuPers, setBaseOuPers] = useState("SistemaSelecao");
    return (
        <>
            {baseOuPers === "SistemaSelecao" && <> <SistemaSelecao setBaseOuPers={setBaseOuPers} />
                <button className="back-to-before" onClick={() => props.setCsShow("CS")}>↩</button></>}
            {baseOuPers === "SistemaBase" && <> <SistemaBase />
                <button className="back-to-before" onClick={() => setBaseOuPers("SistemaSelecao")}>↩</button></>}
            {baseOuPers === "SistemaPersonalizado" && <> <SistemaPersonalizado />
                <button className="back-to-before" onClick={() => setBaseOuPers("SistemaSelecao")}>↩</button></>}
        </>
    )
}


export default CriarCampanha