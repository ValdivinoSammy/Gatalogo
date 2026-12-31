import Icone from "../../../../Icone.jsx";
import ListaMaestrias from "./MaestriasView.jsx";

export default function Maestrias({ titulo="Maestrias", modelo, configurar, valores: myMaster, setValores: setmyMaster, filtro, filtrar }) {
    function alterar(id, campo, valor) {
        setmyMaster(lista => lista.map(m => m.id === id ? { ...m, [campo]: valor } : m));
    }

    return (
        <>
            <div className="base-titulo">
                <h2>{titulo}</h2>
                {configurar && <button onClick={() => { filtrar({}); setmyMaster([...myMaster,
                    { id: crypto.randomUUID(), nome: "", bonus: 0 }]); }}>
                    <Icone nome="mais" /> {titulo==="Maestrias"?"Adicionar maestria":"Adicionar"}
                </button>}
            </div>
            <ListaMaestrias titulo={titulo} filtro={filtro} filtrar={filtrar} itens={myMaster} alterar={alterar} modelo={modelo}
                remover={configurar ? id => setmyMaster(lista => lista.filter(m => m.id !== id)) : undefined} />
        </>
    );
}
