import { useEffect, useRef, useState } from "react";
import { carregarFoto } from "../../services/banco.js";
import Foto from "../Foto.jsx";
import Busca from "../Busca.jsx";
import { useDeslize } from "../movimento.js";
import "./comunidade.css";

const downloads = new Map();
function buscarAvatar(caminho) {
    if (!downloads.has(caminho)) {
        downloads.set(caminho, carregarFoto(caminho).finally(()=>downloads.delete(caminho)));
    }
    return downloads.get(caminho);
}

export function Autor({ item }) {
    const autor = useRef(null);
    const [foto, definir] = useState();
    useEffect(() => {
        if (!item.fotoAutor) return;
        let ativo = true;
        const observador = new IntersectionObserver(([entrada]) => {
            if (!entrada.isIntersecting) return;
            observador.disconnect();
            buscarAvatar(item.fotoAutor).then(imagem => {
                if (ativo) definir({ caminho:item.fotoAutor, imagem });
            });
        }, { rootMargin:"180px" });
        observador.observe(autor.current);
        return () => { ativo=false; observador.disconnect(); };
    }, [item.fotoAutor]);
    return <span ref={autor} className="com-autor">
        {item.fotoAutor && foto?.caminho !== item.fotoAutor
            ? <span className="foto-pendente" aria-hidden="true"/>
            : <Foto alt="" arquivo={foto?.caminho === item.fotoAutor ? foto?.imagem : undefined}/>}
        <strong><span>@</span>{item.autor || "jogador"}</strong>
    </span>;
}

export function Tags({ item }) {
    if (!item.categorias.length) return null;
    return <span className="com-tags">{item.categorias.map(c=><span key={c}>{c}</span>)}</span>;
}

export function Curtida({ item, curtir, ocupado }) {
    const [animar, iniciar] = useState(false);
    return <button type="button" className="com-curtir" aria-pressed={item.curtido}
        aria-label={`Curtir ${item.nome}, ${item.curtidas} curtidas`} disabled={ocupado}
        data-animar={animar && item.curtido} onClick={() => {
            iniciar(!item.curtido);
            curtir(item);
        }}>
        <span aria-hidden="true" onAnimationEnd={()=>iniciar(false)}>
            <svg viewBox="0 0 24 24" width="24" height="24" stroke="currentColor" strokeWidth="1.8" fill="none">
                <path d="M12 21C9 18 2 14 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 6-7 10-10 13Z"/>
            </svg>
        </span>
        {item.curtidas}
    </button>;
}

const normalizar = texto => texto.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().trim();

export default function Comunidade({ lista, aba, ir, abrir, curtir, ocupado, abas, filtros, filtrar }) {
    const { busca, ordem } = filtros;
    const nav = useDeslize();
    const termo = normalizar(busca);
    const itens = lista.filter(i=> i.tipo===aba && i.visibilidade==="publico" &&
        (ordem!=="minhas" || i.curtido) &&
        normalizar([i.nome,"@"+(i.autor || "jogador"),...i.categorias].join(" ")).includes(termo));
    itens.sort((a,b)=> (["data","minhas"].includes(ordem) ? 0 : b[ordem]-a[ordem]) || b.data.localeCompare(a.data));
    return <>
        <div className="com-barra">
            {abas && <nav aria-label="Criações da comunidade" ref={nav}>
                {Object.entries(abas).map(([id,n])=><button key={id} aria-pressed={id===aba}
                    onClick={()=>{ir(id);filtrar({...filtros,busca:""});}}>{n}</button>)}
            </nav>}
            <div className="com-filtros">
                <Busca titulo={aba==="sistema"?"Buscar sistemas":"Buscar modelos"} valor={busca}
                    alterar={busca=>filtrar({...filtros,busca})}/>
                <select aria-label="Ordenação" value={ordem} onChange={e=>filtrar({...filtros,ordem:e.target.value})}>
                    <option value="curtidas">Mais curtidos</option>
                    <option value="importacoes">Mais importados</option>
                    <option value="data">Recentes</option>
                    <option value="tendencia">Tendências · 7 dias</option>
                    <option value="minhas">Curtidos por mim</option>
                </select>
            </div>
        </div>
        <ul key={JSON.stringify([aba,termo,ordem])} className="com-tabela" tabIndex={0} aria-label={aba==="sistema"?"Sistemas da comunidade":"Modelos da comunidade"}>
            {itens.map(i=><li key={i.id}>
                <button className="com-abrir" disabled={ocupado} onClick={()=>abrir(i.codigo)}>
                    <Autor item={i}/>
                    <span className="com-nome"><strong>{i.nome}</strong><Tags item={i}/></span>
                </button>
                <div className="com-lado"><span>v0.{i.versao}</span>
                    <Curtida item={i} curtir={curtir} ocupado={ocupado}/>
                </div>
            </li>)}
        {!itens.length && <li className="com-vazia"><p role="status">{termo?"Nenhuma criação encontrada.":ordem==="minhas"?"Você ainda não curtiu nenhuma dessas publicações.":"Ainda não há publicações aqui."}</p></li>}
        </ul>
        <div className="st-acoes com-rodape">
            <details><summary>Abrir por código</summary>
                <form className="st-acoes" onSubmit={e=>{e.preventDefault();abrir(e.currentTarget.codigo.value.trim());}}>
                    <input name="codigo" placeholder="Código de importação" aria-label="Código de importação" required/>
                    <button disabled={ocupado}>Abrir por código</button>
                </form>
            </details>

        </div>
    </>;
}
