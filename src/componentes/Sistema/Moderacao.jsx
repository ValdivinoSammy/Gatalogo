import { useEffect, useState } from "react";
import Carregamento from "../Carregamento.jsx";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";

function revisar(denuncia=null, ocultar=false) {
    return resultado(obterCliente().rpc("moderar_estudio",{denuncia,ocultar}));
}

function Provas({ id }) {
    const [anexos, listar] = useState(null);
    const [erro, avisar] = useState(false);
    async function abrir() {
        try {
            const imagens = await resultado(obterCliente().rpc("provas_denuncia",{denuncia_id:id}));
            listar(imagens ?? []);
            avisar(false);
        } catch { avisar(true); }
    }
    return <>
        {anexos ? anexos.length ? anexos.map((src,i)=>
            <img className="com-prova" src={src} key={i} alt={"Prova "+(i+1)}/>) : <p>Sem anexos.</p>
            : <button className="ms-secundario" onClick={abrir}>Consultar provas</button>}
        {erro && <p role="alert">Não foi possível abrir as provas.</p>}
    </>;
}

export default function Moderacao({ abrir, abrindo }) {
    const [lista, definir] = useState(null);
    const [erro, avisar] = useState("");
    const [ocupado, bloquear] = useState(false);
    const [tentativa, repetir] = useState(0);
    useEffect(()=>{
        let ativo=true;
        Promise.resolve().then(()=>ativo && revisar()).then(itens=>{if(ativo) definir(itens ?? false);}).catch(()=>{if(ativo) avisar("Não foi possível carregar as denúncias.");});
        return ()=>{ativo=false;};
    },[tentativa]);
    async function decidir(id,ocultar) {
        bloquear(true);
        avisar("");
        try { definir(await revisar(id,ocultar) ?? false); }
        catch { avisar("Não foi possível concluir a análise."); }
        finally { bloquear(false); }
    }
    if (abrindo) return null;
    if (lista === false) return <p role="alert">Acesso restrito à moderação.</p>;
    if (!lista && !erro) return <Carregamento mensagem="Buscando denúncias…"/>;
    return <section className="st-pilha">
        <header className="ms-capa">
            <h1>Denúncias</h1>
            <p>Confira as publicações denunciadas e analise as provas enviadas pela comunidade.</p>
            <div className="st-acoes">
            <button className="ms-secundario" disabled={ocupado} onClick={()=>{definir(null);avisar("");repetir(n=>n+1);}}>Atualizar</button></div>
        </header>
        {erro && <p role="alert">{erro}</p>}
        {lista && <h2>Pendentes · {lista.length}</h2>}
        {lista?.length===0 && <p className="st-bloco">Nenhuma denúncia pendente.</p>}
        {lista?.map(d=><div className="st-bloco" key={d.id}>
            <h3>{d.nome || "Publicação excluída"} · {d.motivo}</h3>
            <p>{d.detalhe}</p>
            <Provas id={d.id}/>
            <div className="st-acoes">
                {d.codigo && <button onClick={()=>abrir(d.codigo)}>Ver publicação</button>}
                <button disabled={ocupado} onClick={()=>decidir(d.id,false)}>Arquivar denúncia</button>
                {d.codigo && <button disabled={ocupado} onClick={()=>decidir(d.id,true)}>Tornar privada</button>}
            </div>
        </div>)}
    </section>;
}
