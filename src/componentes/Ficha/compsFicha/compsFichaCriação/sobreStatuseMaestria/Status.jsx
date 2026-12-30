import BarraProgresso from "../../../../BarraDeProgresso/BarraProgresso.jsx";

export default function Status({ valores: status, setValores: setStatus }) {
    function campo(chave, nome) {
        return <label>{nome}
            <input type="number" min="0" value={status[chave] ?? ""}
                onChange={e => setStatus({ ...status, [chave]: e.target.value })} />
        </label>;
    }
    return (
        <>
            <div className="base-titulo"><h2>Status</h2></div>
            {["PV", "MMS"].filter(chave => chave === "PV" || status.MMSMAX != null).map(chave => (
                <div key={chave} className="base-recurso">
                    <BarraProgresso status={status} campo={chave} />
                    <div className="base-opcoes">
                        {campo(chave, "Atual")}
                        {campo(chave + "MAX", "Máximo")}
                        {chave === "MMS" && <label>Cor
                            <select value={status.MMSCOLOR ?? "blue"}
                                onChange={e => setStatus({ ...status, MMSCOLOR: e.target.value })}>
                                <option value="blue">Azul</option>
                                <option value="red">Vermelho</option>
                            </select>
                        </label>}
                    </div>
                </div>
            ))}
            <div className="base-opcoes">
                {status.DEF != null && campo("DEF", "Defesa")}
                {status.MOV != null && campo("MOV", "Movimento")}
            </div>
        </>
    );
}
