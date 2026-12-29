import { useContext, useEffect, useRef, useState } from "react";
import { FichaContext } from "../../../../../contexts/FichaContext.jsx";
import Foto from "../../../../Foto.jsx";
import "./inventario.css";

function EditorItem({ item, fechar, aplicar }) {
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
            peso: Number(campos.get("peso")),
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
                        <input type="number" name="quantidade" step="any" defaultValue={item.quantidade} />
                    </label>
                    <label>Peso
                        <input type="number" name="peso" step="any" defaultValue={item.peso} />
                    </label>
                </div>
                <div className="acoes-editor-item">
                    <button type="button" onClick={fechar}>Cancelar</button>
                    <button type="submit">Aplicar à ficha</button>
                </div>
            </form>
        </dialog>
    );
}

function Inventario() {
    const { inventario, setInventario } = useContext(FichaContext);
    const [editando, setEditando] = useState(null);

    function aplicar(item) {
        setInventario(itens => itens.map(atual => atual.id === item.id ? item : atual));
        setEditando(null);
    }

    return (
        <>
            {editando && <EditorItem item={editando} fechar={() => setEditando(null)} aplicar={aplicar} />}
            <div className="atributos-box">
                {inventario.map(item => {
                    return (
                        <div className="card-atributo" key={item.id}>
                            <div className="card-atributo-superior card-img-inv">
                                <button type="button" aria-label={"Editar " + item.nome} onClick={() => setEditando(item)} className="fs-0 btn-item-inv">🖊</button>
                                <Foto className="item-imagem" alt="Item" arquivo={item.imagem} padrao={import.meta.env.BASE_URL + "Gato_semLogo.png"} />
                            </div>
                            <div className="atributos rolagem" id="card-item-inferior">
                                <p className="no-m">{item.nome}</p>
                                <p className="no-m" >{`x${item.quantidade}`}</p>
                                <p className="no-m" >{`${item.peso} Peso`}</p>
                            </div>
                        </div>
                    )
                })}
            </div>
        </>
    )
}

export default Inventario
