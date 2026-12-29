import { useContext } from "react";
import { FichaContext } from "../../../../../contexts/FichaContext";
import "./editMaestrias.css";

function Maestrias() {
    const { alterarMaster, myMaster, numberDeMaster, setnumberDeMaster } = useContext(FichaContext);


    return (
        <div className="maestrias bbp fs-0">
            <div className="borda-left d-f gap">
                <h2 className="sub-t f1">Maestrias</h2>
                <button onClick={() => { if (numberDeMaster === 0) return; setnumberDeMaster(numberDeMaster - 1) }} className="fs-0 btn-mais-maestria">➖</button>
                <button onClick={() => setnumberDeMaster(numberDeMaster + 1)} className="fs-0 btn-mais-maestria">➕</button>
            </div>
            <div className="rolagem">
                {myMaster.map(master => {
                    return (
                        <div key={master.id} className="maestrias-lista ajust">
                            <div className="line-lista">
                                <input className="no-input input-maestria f1 " type="text" maxLength={25} value={master.nome} onChange={e => alterarMaster(master.id, true, e.target.value)} />
                                <div className="bonus input-maestria ">+<input className="no-input" type="text" inputMode="numeric" maxLength={2} value={master.bonus} onChange={e => alterarMaster(master.id, false, e.target.value)} /></div>
                            </div>
                        </div>
                    )
                })}
            </div>
        </div>
    )
}

export default Maestrias