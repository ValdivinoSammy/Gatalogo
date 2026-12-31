import { abrirPeloBotao } from "../movimento.js";
import { lazy, Suspense, useRef, useState } from "react";
import { nomeMaestrias } from "../../services/modelos.js";
import { secoes } from "../../services/tabelasFicha.js";
import { definirVisibilidade, listarModelos, vincularModelo } from "../../services/modelosBanco.js";
import "./modeloSala.css";

const EditorModelo = lazy(() => import("../Sistema/EditorModelo.jsx"));

function Permissoes({ dados, executar, sala }) {
    const titulos = { ...secoes, myMaster: nomeMaestrias(dados.modelo) };
    const extras = Object.keys(titulos).flatMap(tipo =>
        dados.modelo.grupos[tipo].slice(1).map(t => ({ tipo, t })));
    const [chave, selecionar] = useState("");
    const atual = extras.find(({ tipo, t }) => tipo + ":" + t.id === chave) ?? extras[0];
    if (!atual) return <p>Este modelo só tem tabelas padrão. Elas ficam sempre visíveis.</p>;
    const { tipo, t } = atual;
    const alterar = (mostrar, pessoa) => executar(() => definirVisibilidade(sala, tipo, t.id, mostrar, pessoa));
    return <>
        <label>Tabela adicional
            <select value={tipo + ":" + t.id} onChange={e => selecionar(e.target.value)}>
                {Object.entries(titulos).map(([tipo, titulo]) => {
                    const tabelas = dados.modelo.grupos[tipo].slice(1);
                    return tabelas.length > 0 && <optgroup key={tipo} label={titulo}>
                        {tabelas.map(t => <option key={t.id} value={tipo + ":" + t.id}>{titulo} · {t.nome}</option>)}
                    </optgroup>;
                })}
            </select>
        </label>
        <p><strong>{t.oculta ? "Oculta" : "Visível"}</strong> para novos jogadores. As ações em grupo <strong>redefinem as escolhas individuais</strong>.</p>
        <div className="mt-acoes">
            <button onClick={() => alterar(true)}>Revelar para todos</button>
            <button className="cp-claro" onClick={() => alterar(false)}>Ocultar de todos</button>
        </div>
        <h3>Quem pode ver</h3>
        {!dados.jogadores.length && <p>Ainda não há jogadores nesta campanha.</p>}
        {dados.jogadores.map(j => {
            const excecao = j.excecoes.find(e => e.tipo === tipo && e.id === t.id);
            return <label className="mt-pessoa" key={j.id}>
                <input type="checkbox" checked={excecao?.visivel ?? !t.oculta}
                    onChange={e => alterar(e.target.checked, j.id)} />
                <span>{j.nome} @{j.usuario}</span>
            </label>;
        })}
    </>;
}

export default function ModeloSala({ sala, mestre, dados, atualizar }) {
    const dialogo = useRef(null);
    const [aberta, abrirPrevia] = useState(false);
    const [lista, listar] = useState(null);
    const [id, selecionar] = useState("");
    const [erro, avisar] = useState("");
    const [ocupado, bloquear] = useState(false);
    async function executar(acao) {
        bloquear(true);
        avisar("");
        try {
            await acao();
            await atualizar();
        } catch {
            avisar("Não foi possível atualizar o modelo. Confira a conexão e tente novamente.");
        } finally { bloquear(false); }
    }

    async function abrir(e) {
        avisar("");
        abrirPrevia(true);
        abrirPeloBotao(dialogo.current, e.currentTarget);
        if (!dados && mestre) {
            listar(null);
            selecionar("");
            try { listar(await listarModelos()); }
            catch { avisar("Não foi possível buscar seus modelos."); }
        }
    }

    if (dados === undefined || (!mestre && !dados)) return null;
    return <>
        <button className="cp-claro" onClick={abrir}>{!mestre ? "Ver modelo da campanha"
            : dados ? "Gerenciar visibilidade" : "Vincular modelo de ficha"}</button>
        <dialog className={"mt-dialogo" + (mestre ? "" : " mt-previa")} ref={dialogo} onClose={() => abrirPrevia(false)} aria-label="Modelo da campanha">
            {mestre ? <>
                <h2>{dados ? "Visibilidade das tabelas" : "Vincular modelo de ficha"}</h2>
                <fieldset disabled={ocupado}>
                    {dados ? <Permissoes {...{ dados, executar, sala }} /> : lista?.length ? <>
                        <label>Modelo
                            <select value={id} onChange={e => selecionar(e.target.value)}>
                                <option value="">Escolha um modelo</option>
                                {lista.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                            </select>
                        </label>
                        <p>A campanha receberá uma cópia permanente. Você <strong>não poderá trocar o modelo depois</strong>. As fichas atuais ficam como estão.</p>
                        <button disabled={!id} onClick={() => executar(() => vincularModelo(sala, id))}>Confirmar vínculo</button>
                    </> : !erro && <p>{lista ? "Crie um modelo em Sistemas para vinculá-lo aqui." : "Buscando modelos…"}</p>}
                </fieldset>
                {erro && <p role="alert">{erro}</p>}
                <button className="cp-claro" onClick={() => dialogo.current.close()}>Fechar</button>
            </> : aberta && <Previa dados={dados} dialogo={dialogo} />}
        </dialog>
    </>;
}

function Previa({ dados, dialogo }) {
    return <Suspense fallback={<p>Buscando modelo…</p>}>
        <EditorModelo key={JSON.stringify(dados.modelo)} inicial={dados.modelo} jogador
            voltar={() => dialogo.current.close()} />
    </Suspense>;
}
