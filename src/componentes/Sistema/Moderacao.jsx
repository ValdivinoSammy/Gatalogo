import { useEffect, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";

function revisar(denuncia=null, ocultar=false) {
    return resultado(obterCliente().rpc("moderar_estudio",{denuncia,ocultar}));
}

export default function Moderacao({ abrir, atualizar }) {
    const [lista, definir] = useState(null);
    const [erro, avisar] = useState("");
    useEffect(()=>{
        let ativo=true;
        revisar().then(itens=>{if(ativo) definir(itens);}).catch(()=>{});
        return ()=>{ativo=false;};
    },[]);
    async function decidir(id,ocultar) {
        try { definir(await revisar(id,ocultar)); await atualizar(); }
        catch { avisar("Não foi possível concluir a análise."); }
    }
    if (!lista) return null;
    return <details className="st-bloco">
        <summary>Denúncias pendentes · {lista.length}</summary>
        {lista.map(d=><div className="st-bloco" key={d.id}>
            <h3>{d.nome || "Publicação excluída"} · {d.motivo}</h3>
            <p>{d.detalhe}</p>
            <div className="st-acoes">
                {d.codigo && <button onClick={()=>abrir(d.codigo)}>Ver publicação</button>}
                <button onClick={()=>decidir(d.id,false)}>Arquivar denúncia</button>
                {d.codigo && <button onClick={()=>decidir(d.id,true)}>Tornar privada</button>}
            </div>
        </div>)}
        {erro && <p role="alert">{erro}</p>}
    </details>;
}
