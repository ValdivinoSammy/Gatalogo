import { useRef, useState } from "react";
import Icone from "../Icone.jsx";
import { capaValida, prepararCapa } from "./capa.js";
import "./capa.css";

export default function Capa({ valor, alterar, processando, bloquear }) {
    const arquivo = useRef(null);
    const [arrastando, destacar] = useState(false);
    const [erro, avisar] = useState("");
    const temCapa = capaValida(valor);

    async function selecionar(lista) {
        if (processando || !lista.length) return;
        if (lista.length > 1) return avisar("Selecione uma imagem por vez.");
        bloquear(true);
        avisar("");
        try {
            alterar(await prepararCapa(lista[0]));
        } catch (e) {
            avisar(e.message);
        } finally {
            bloquear(false);
        }
    }

    return <div className="st-envio" role="group" aria-label="Capa">
        <span>Capa <small>(opcional)</small></span>
        <input hidden type="file" ref={arquivo} accept="image/jpeg,image/png,image/webp"
            aria-label="Arquivo da capa" onChange={e => {
                selecionar(e.target.files);
                e.target.value = "";
            }}/>
        <div className="st-envio-area" data-arrastando={arrastando}
            onDragOver={e => { e.preventDefault(); destacar(true); }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) destacar(false); }}
            onDrop={e => { e.preventDefault(); destacar(false); selecionar(e.dataTransfer.files); }}>
            {temCapa && <img className="st-capa" alt="Prévia da capa" src={valor} referrerPolicy="no-referrer"/>}
            <div className="st-envio-opcoes">
                <button type="button" disabled={processando} onClick={() => arquivo.current.click()}>
                    <Icone nome="foto"/>{processando ? "Preparando imagem…" : temCapa ? "Alterar capa" : "Selecionar imagem"}
                </button>
                {valor && <button type="button" className="ms-secundario" disabled={processando}
                    onClick={() => { avisar(""); alterar(""); }}>
                    <Icone nome="excluir"/>Remover capa
                </button>}
                {!valor && <span>ou arraste a imagem para cá</span>}
            </div>
            <small>JPG, PNG ou WebP de até 10 MB. Prefira uma imagem horizontal.</small>
        </div>
        {erro && <span role="alert">{erro}</span>}
    </div>;
}
