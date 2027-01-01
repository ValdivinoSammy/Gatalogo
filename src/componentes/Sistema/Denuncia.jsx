import { useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";
import Icone from "../Icone.jsx";
import { abrirPeloBotao } from "../movimento.js";
import { prepararCapa } from "./capa.js";
import { servidor } from "./estudio.js";

export default function Denuncia({ item }) {
    const painel = useRef(null);
    const [imagens, anexar] = useState([]);
    const [erro, avisar] = useState("");
    const [estado, alterar] = useState("");
    const ocupado = !!estado && estado!=="enviada";
    async function preparar(e) {
        const arquivos = [...e.target.files];
        e.target.value="";
        if (arquivos.length + imagens.length > 3) return avisar("Escolha no máximo três imagens.");
        avisar("");
        alterar("Lendo imagens…");
        try {
            const novas = [];
            for (const arquivo of arquivos) novas.push(await prepararCapa(arquivo,true));
            anexar([...imagens,...novas]);
        } catch (erro) { avisar(erro.message); }
        finally { alterar(""); }
    }
    async function enviar(e) {
        e.preventDefault();
        if (ocupado) return;
        const dados = new FormData(e.currentTarget);
        const motivo = dados.get("motivo"), detalhe = dados.get("detalhe");
        alterar("Enviando…");
        avisar("");
        try {
            await resultado(obterCliente().rpc("denunciar_criacao",{
                obra_id:item.id, codigo_obra:item.codigo, razao:motivo, relato:detalhe, imagens
            })).catch(erro=>{
                if (erro.code==="PGRST202" && !imagens.length)
                    return servidor("denunciar",{id:item.id,codigo:item.codigo,motivo,detalhe});
                throw erro;
            });
            alterar("enviada");
            anexar([]);
            painel.current.scrollTop=0;
            requestAnimationFrame(()=>painel.current?.querySelector("button")?.focus());
        } catch (erro) {
            alterar("");
            avisar(erro.code==="P0001" ? erro.message : erro.code==="PGRST202" ? "Envio de anexos indisponível. Suas imagens ainda não foram enviadas." : "Falha no envio. Confira a conexão e tente novamente.");
        }
    }
    return <>
        <button className="ms-secundario com-denunciar" onClick={e=>abrirPeloBotao(painel.current,e.currentTarget)}>
            <Icone nome="bandeira"/> Denunciar publicação
        </button>
        <dialog ref={painel} className="com-denuncia" aria-labelledby="denuncia-titulo"
            onCancel={e=>{if(ocupado)e.preventDefault();}}
            onClose={()=>{if(estado==="enviada") alterar("");}}>
            <div className="st-bloco">
                <div className="st-acoes"><h2 id="denuncia-titulo">Denunciar publicação</h2>
                    <button aria-label="Fechar denúncia" disabled={ocupado} className="ms-secundario" onClick={()=>painel.current.close()}><Icone nome="fechar"/></button></div>
                {estado==="enviada" ? <p role="status"><strong>Denúncia enviada.</strong> A equipe de moderação vai analisar a publicação.</p> :
                <form className="st-pilha" onSubmit={enviar}>
                    <strong>{item.nome}</strong>
                    <label>Motivo<select name="motivo"><option>Direitos autorais</option><option>Privacidade</option><option>Abuso</option><option>Outro</option></select></label>
                    <label>Detalhes (opcional)<textarea rows="4" name="detalhe" maxLength={4000}/></label>
                    <label>Anexar provas (opcional)
                        <input type="file" multiple accept="image/jpeg,image/png,image/webp" disabled={ocupado || imagens.length===3} onChange={preparar}/>
                        <small>Até 3 imagens JPG, PNG ou WebP de 10 MB cada. As imagens serão reduzidas e só a moderação poderá vê-las.</small>
                    </label>
                    {!!imagens.length && <div className="st-acoes">{imagens.map((src,i)=>
                        <button className="ms-secundario" key={i} type="button" disabled={ocupado} aria-label={"Remover imagem "+(i+1)} onClick={()=>anexar(imagens.filter((_,j)=>i!==j))}>
                            <img src={src} alt=""/><Icone nome="fechar"/>
                        </button>)}</div>}
                    {erro && <p role="alert">{erro}</p>}
                    <button disabled={ocupado}>{estado || "Enviar denúncia"}</button>
                </form>}
            </div>
        </dialog>
    </>;
}
