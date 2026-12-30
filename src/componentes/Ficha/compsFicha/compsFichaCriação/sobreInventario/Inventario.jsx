import { totalItens } from "../../../../../services/fichaBase.js";
import Icone from "../../../../Icone.jsx";
import { useEffect, useRef, useState } from "react";
import Foto from "../../../../Foto.jsx";
import "./inventario.css";

function EditorItem({ item, fechar, aplicar, peso, disponivel }) {
    const dialogo = useRef(null);
    const arquivo = useRef(null);
    const [imagem, setImagem] = useState(null);

    useEffect(() => {
        const janela = dialogo.current;
        janela.showModal();
        return () => janela.close();
    }, []);

    function salvar(evento) {
        evento.preventDefault();
        const campos = new FormData(evento.currentTarget);
        aplicar({
            ...item,
            nome: campos.get("nome"),
            quantidade: Number(campos.get("quantidade")),
            peso: peso ? Number(campos.get("peso")) : 0,
            imagem: imagem ?? item.imagem,
        });
    }

    return (
        <dialog ref={dialogo} className="editor-item" aria-labelledby="titulo-item"
            onCancel={fechar} onClick={e => { if (e.target === e.currentTarget) fechar(); }}>
            <form onSubmit={salvar}>
                <h2 id="titulo-item">Editar item</h2>
                <div className="imagem-editor-item">
                    <Foto arquivo={imagem ?? item.imagem} padrao={import.meta.env.BASE_URL + "Gato_semLogo.png"} alt="Prévia do item" />
                    <button type="button" onClick={() => arquivo.current.click()}>
                        {imagem || item.imagem ? "Trocar imagem" : "Enviar imagem"}
                    </button>
                    <input ref={arquivo} id="imagem-item" type="file" hidden
                        accept="image/jpeg,image/png,image/webp,image/gif,image/avif,image/bmp"
                        onChange={e => setImagem(e.target.files[0] ?? null)} />
                </div>
                <label>Nome do item
                    <input name="nome" maxLength={20} defaultValue={item.nome} />
                </label>
                <div className="campos-editor-item">
                    <label>Quantidade
                        <input type="number" name="quantidade" required min="1" max={disponivel} step="1" defaultValue={item.quantidade} />
                    </label>
                    {peso && <label>Peso
                        <input type="number" name="peso" min="0" step="any" defaultValue={item.peso} />
                    </label>}
                </div>
                <div className="acoes-editor-item">
                    <button type="button" onClick={fechar}>Cancelar</button>
                    <button type="submit">Aplicar à ficha</button>
                </div>
            </form>
        </dialog>
    );
}

function Inventario({ modelo, configurar, valores: inventario, setValores: setInventario, regras, setRegras }) {
    const [editando, setEditando] = useState(null);

    const total = totalItens(inventario);
    const peso = inventario.reduce((soma, item) => soma + item.quantidade * item.peso, 0);
    const limite = regras.limiteItens;

    function aplicar(item) {
        setInventario(itens => itens.map(atual => atual.id === item.id ? item : atual));
        setEditando(null);
    }

    return (
        <>
            <div className="base-titulo">
                <h2>Inventário</h2>
                {!modelo && <div className="base-opcoes">
                    <button aria-label="Remover último item" disabled={!inventario.length}
                        onClick={() => setInventario(inventario.slice(0, -1))}><Icone nome="menos" /></button>
                    <button aria-label="Adicionar item" disabled={limite != null && total >= limite}
                        onClick={() => setInventario([...inventario, {
                            id: crypto.randomUUID(), nome: "Item " + (inventario.length + 1), quantidade: 1, peso: 0,
                        }])}><Icone nome="mais" /> Adicionar item</button>
                </div>}
            </div>
            {configurar && <div className="base-opcoes">
                <label><input type="checkbox" checked={regras.peso}
                    onChange={e => setRegras({ ...regras, peso: e.target.checked })} /> Peso por item</label>
                <label>Limite de itens
                    <input type="number" min="0" placeholder="Livre" value={limite ?? ""}
                        onChange={e => setRegras({ ...regras, limiteItens: e.target.value === "" ? null : Number(e.target.value) })} />
                </label>
            </div>}
            {!modelo && <>
            <p className="no-m">{total}{limite != null && " / " + limite} itens
                {regras.peso && " · Peso total " + Number(peso.toFixed(2))}</p>
            {editando && <EditorItem item={editando} peso={regras.peso}
                disponivel={limite == null ? undefined : limite - total + Number(editando.quantidade)} fechar={() => setEditando(null)} aplicar={aplicar} />}
            {!inventario.length ? <p className="maestria-vazia">Inventário vazio.</p> : <div className="atributos-box">
                {inventario.map(item => {
                    return (
                        <div className="card-atributo" key={item.id}>
                            <div className="card-atributo-superior card-img-inv">
                                <button type="button" aria-label={"Editar " + item.nome} onClick={() => setEditando(item)} className="fs-0 btn-item-inv"><Icone nome="editar" tamanho={16} /></button>
                                <Foto className="item-imagem" alt="Item" arquivo={item.imagem} padrao={import.meta.env.BASE_URL + "Gato_semLogo.png"} />
                            </div>
                            <div className="atributos rolagem card-item-inferior">
                                <p className="no-m">{item.nome}</p>
                                <p className="no-m" >{`x${item.quantidade}`}</p>
                                {regras.peso && <p className="no-m">Peso {item.peso}</p>}
                            </div>
                        </div>
                    )
                })}
            </div>}
            </>}
        </>
    )
}

export default Inventario
