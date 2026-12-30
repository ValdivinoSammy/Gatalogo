import Segurar from "../Segurar.jsx";
import { listarModelos, salvarModelo } from "../../services/modelosBanco.js";
import { abasFixas } from "../../services/tabelasFicha.js";
import { useEffect, useRef, useState } from "react";
import Icone from "../Icone.jsx";
import { novoModelo } from "../../services/modelos.js";
import EditorModelo from "./EditorModelo.jsx";
import "./sistemas.css";

function carregar(chave) {
    try {
        const lista = JSON.parse(localStorage.getItem(chave) ?? "[]");
        return Array.isArray(lista) ? lista : null;
    } catch {
        return null;
    }
}

export default function Sistemas({ dono }) {
    const chave = "gatalogo:modelos:v1:" + (dono ?? "visitante");
    const [lista, setLista] = useState(() => dono ? null : carregar(chave));
    const [editor, setEditor] = useState(null);
    const [excluir, setExcluir] = useState(null);
    const [erro, setErro] = useState("");
    const janela = useRef(null);

    useEffect(() => {
        if (!dono) return;
        let ativo = true;
        const locais = carregar(chave);
        listarModelos(locais ?? []).then(dados => {
            if (!ativo) return;
            setLista(dados);
            if (locais?.length) localStorage.removeItem(chave);
        }).catch(() => { if (ativo) setErro("Não foi possível sincronizar os modelos. Tente abrir a página novamente."); });
        return () => { ativo = false; };
    }, [dono, chave]);

    async function gravar(modelo, apagar = false) {
        const atuais = dono ? lista : carregar(chave);
        if (!atuais) throw new Error("Modelos indisponíveis");
        const proximos = atuais.filter(item => item.id !== modelo.id);
        if (!apagar) proximos.unshift(modelo);
        if (dono) await salvarModelo(modelo, apagar);
        else localStorage.setItem(chave, JSON.stringify(proximos));
        setLista(proximos);
        setErro("");
        return dono ? "Modelo salvo na sua conta." : "Modelo salvo neste navegador.";
    }

    if (editor) return <EditorModelo inicial={editor} salvar={gravar} voltar={() => setEditor(null)} />;

    return (
        <main className="ms-biblioteca">
            <div className="ms-capa">
                <h1>Modelos de ficha</h1>
                <p>Defina o que os jogadores vão preencher na sua mesa.</p>
                <button disabled={!lista} onClick={() => setEditor(novoModelo())}>
                    <Icone nome="mais" /> Criar modelo
                </button>
            </div>
            <section>
                <h2>Meus modelos</h2>
                <p>{lista ? (dono ? "Salvos na sua conta. Cada campanha usa uma cópia independente." : "Salvos neste navegador.")
                    : dono ? !erro && "Buscando modelos…" : "Não foi possível acessar os modelos deste navegador."}</p>
                {erro && <p role="alert">{erro}</p>}
                {lista?.length === 0 && <p className="maestria-vazia">Crie seu primeiro modelo para personalizar atributos, recursos e abas.</p>}
                {lista?.map(item => (
                    <div key={item.id} className="ms-item">
                        <div><h3>{item.nome}</h3><p>{Object.keys(abasFixas).length + item.abas.length} abas · {item.grupos.atributos.length} {item.grupos.atributos.length === 1 ? "tabela de atributos" : "tabelas de atributos"}</p></div>
                        <button onClick={() => setEditor(item)}>Editar modelo</button>
                        <button className="ms-secundario" onClick={() => {
                            setExcluir(item);
                            janela.current.showModal();
                        }}>Excluir</button>
                    </div>
                ))}
            </section>
            <dialog ref={janela} className="convites-modal" aria-labelledby="ms-excluir">
                <h2 id="ms-excluir">Excluir o modelo “{excluir?.nome}”?</h2>
                <div className="convites-acoes">
                    <button onClick={() => janela.current.close()}>Cancelar</button>
                    <Segurar confirmar={async () => {
                        try { await gravar(excluir, true); }
                        catch { setErro("Não foi possível excluir o modelo."); }
                        janela.current.close();
                    }} />
                </div>
            </dialog>
        </main>
    );
}
