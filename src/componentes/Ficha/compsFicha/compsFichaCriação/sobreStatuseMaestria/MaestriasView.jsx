import { useContext } from "react"
import { FichaContext } from "../../../../../contexts/FichaContext"

function MaestriasView() {
    const { myMaster } = useContext(FichaContext);

    return (
        <>
            <div className="atributos-box">
                {myMaster.map(master => {
                    return (
                        <div className="card-atributo" key={master.id}>
                            <div className="card-atributo-superior">
                                <p className="no-m">{master.nome}</p>
                            </div>
                            <div className="atributos masterView-ajust"><p className="no-m" >{`+${master.bonus}`}</p></div>
                        </div>
                    )
                })}
            </div>
        </>
    )
}

export default MaestriasView