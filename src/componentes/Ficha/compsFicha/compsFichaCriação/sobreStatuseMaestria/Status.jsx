import { useContext, useState } from "react";
import BarraProgresso from "../../../../BarraDeProgresso/BarraProgresso.jsx";
import { FichaContext } from "../../../../../contexts/FichaContext.jsx";
import "./editStatus.css";

function Status() {
    const [editStatus, seteditStatus] = useState(false);
    const {status, setStatus} = useContext(FichaContext);

    function saveStatus(evento) {
        evento.preventDefault();
        setStatus(Object.fromEntries(new FormData(evento.currentTarget)));
        seteditStatus(false);
    }

    return (
        <div className="status bbp">
            {editStatus && <>
                <div className="doc-out" onClick={() => seteditStatus(false)} />
                <form className="card-edit-status" onSubmit={saveStatus}>
                    <div className="d-f gap">
                        <p className="p-status f1">PV / PV maximo: </p>
                        <input className="input-edit-status fs-0" type="number" name="PV" aria-label="PV" defaultValue={status.PV} />
                        <input className="input-edit-status fs-0" type="number" name="PVMAX" aria-label="PVMAX" defaultValue={status.PVMAX} />
                    </div>
                    <div className="d-f gap">
                        <p className="p-status f1">MMS / MMS maximo: </p>
                        <input className="input-edit-status fs-0" type="number" name="MMS" aria-label="MMS" defaultValue={status.MMS} />
                        <input className="input-edit-status fs-0" type="number" name="MMSMAX" aria-label="MMSMAX" defaultValue={status.MMSMAX} />
                    </div>
                    <div className="d-f">
                        <p className="p-status f1">Defesa: </p>
                        <input className="input-edit-status fs-0" type="number" name="DEF" aria-label="DEF" defaultValue={status.DEF} />
                    </div>
                    <div className="d-f">
                        <p className="p-status f1">Movimento: </p>
                        <input className="input-edit-status fs-0" type="number" name="MOV" aria-label="MOV" defaultValue={status.MOV} />
                    </div>
                    <div className="d-f">
                        <p className="p-status f1">Cor da barra de MMS: </p>
                        <select className="input-edit-status fs-0 selection" name="MMSCOLOR" aria-label="MMSCOLOR" defaultValue={status.MMSCOLOR}>
                            <option  value={"blue"}>Azul</option>
                            <option value={"red"} >Vermelho</option>
                        </select>
                    </div>
                    <button type="submit">Salvar</button>
                </form>
            </>}
            <div className="borda-left d-f mb fs-0">
                <h2 className="sub-t f1">Status</h2>
                <button aria-label="Editar status" onClick={() => seteditStatus(true)} className="fs-0 btn-mais-maestria">🖊</button>
            </div>
            <div className="rolagem">
                {["PV", "MMS"].map(campo => (
                    <div className="line-statu" key={campo}>
                        <BarraProgresso status={status} campo={campo} />
                    </div>
                ))}
                <div className="line-statu d-f">
                    <strong className="f1">🛡 Def  </strong>
                    <strong className="fs-0">{status.DEF}</strong>
                </div>
                <div className="line-statu d-f">
                    <strong className="f1">👟 Mov </strong>
                    <strong className="fs-0">{`${status.MOV} m`}</strong>
                </div>
            </div>
        </div>
    )
}

export default Status