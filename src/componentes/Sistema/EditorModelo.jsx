import Ajuda from "./Ajuda.jsx";
import { Testes } from "./Testes.jsx";
import { ativo, pessoais, visiveis } from "./motor.js";
import { modulos } from "./baseModular.js";
import { useDeslize } from "../movimento.js";
import { sincronizarTabelas } from "../../services/personagens.js";
import "./sistemas.css";
import "./previaBase.css";
import ResumoJogador from "../Ficha/compsFicha/compsFichaCriação/ResumoJogador.jsx";
import Descricao from "../Ficha/compsFicha/compsFichaCriação/Descricao.jsx";
import { useRef, useState } from "react";
import { abasFixas } from "../../services/tabelasFicha.js";
import { campoNovo, instanciarModelo, validarModelo, nomeMaestrias } from "../../services/modelos.js";
import Foto from "../Foto.jsx";
import Icone from "../Icone.jsx";
import Atributos from "../Ficha/compsFicha/compsFichaCriação/sobreAtributos/Atributos.jsx";
import Maestrias from "../Ficha/compsFicha/compsFichaCriação/sobreStatuseMaestria/Maestrias.jsx";
import Inventario from "../Ficha/compsFicha/compsFichaCriação/sobreInventario/Inventario.jsx";
import Tabelas from "../Ficha/compsFicha/compsFichaCriação/Tabelas.jsx";
import "../Ficha/compsFicha/compsFichaCriação/fichaBase.css";
import BarrasModelo from "./BarrasModelo.jsx";
import { AbaPersonalizada, CamposModelo, Respostas } from "./CamposModelo.jsx";

const editores = { atributos: Atributos, myMaster: Maestrias, inventario: Inventario };

function Identidade({ salvo, modelo, instancia, atualizar }) {
    const { personagem } = instancia;
    function mudar(chave, valor) {
        atualizar({ personagem: { ...personagem, [chave]: valor } });
    }
    return (
        <>
            <label className="ms-foto">
                <Foto arquivo={personagem.foto} alt="" />
                {modelo.ativos ? <span><Icone nome="foto"/></span> : "Escolher foto"}
                <input aria-label="Escolher foto" type="file" accept="image/*" onChange={e => mudar("foto", e.target.files[0])} />
            </label>
            <div className="ms-identidade">
            <label>Nome<input maxLength={30} value={personagem.nome} onChange={e => mudar("nome", e.target.value)} /></label>
            {ativo(modelo,"pessoal") && <label>Idade<input type="number" min={0} value={personagem.idade} onChange={e => mudar("idade", e.target.value)} /></label>}
            <Respostas efeitos salvo={salvo?.respostas} campos={pessoais(modelo)} valores={instancia.respostas} atualizar={respostas => atualizar({ respostas })}/>
            </div>
        </>
    );
}

function Secao({ titulo, equipamentos, livre, tipo, grupo, substituir, previa, atual, selecionar, filtro, filtrar }) {
    const tabela = grupo.find(t => t.id === atual) ?? grupo[0];
    const Editor = editores[tipo];
    const [edicao, setEdicao] = useState(null);
    const pessoal = livre && tabela.propria;
    const preencher = previa && !(pessoal && edicao === tabela.id);

    function mudar(dados) {
        substituir(grupo.map(t => t === tabela ? { ...t, ...dados } : t));
    }

    function mudarRecursos(dados) {
        if (!pessoal || preencher) return mudar(dados);
        const regras = dados.regras ?? tabela.regras;
        const vida = dados.valores ?? tabela.valores;
        const valores = { PV: vida.PV, PVMAX: vida.PVMAX };
        for (const barra of regras.barras ?? []) {
            const original = tabela.regras.barras?.find(b => b.id === barra.id);
            const reiniciar = barra.inicial !== original?.inicial;
            for (const chave of [barra.id, barra.id + "MAX"]) {
                valores[chave] = reiniciar ? barra.inicial : tabela.valores[chave] ?? barra.inicial;
            }
        }
        mudar({ regras, valores });
    }

    function setRegras(regras) {
        if (!pessoal || !regras.campos) return mudar({ regras });
        const respostas = Object.fromEntries(regras.campos.filter(c => tabela.respostas?.[c.id] !== undefined)
            .map(c => [c.id, tabela.respostas[c.id]]));
        mudar({ regras, respostas });
    }

    const campos = tabela.regras.campos ?? [];
    return (
        <>
            {(!previa || livre || grupo.length>1) && <Tabelas titulo={titulo} tipo={tipo} tabelas={grupo} atual={tabela} selecionar={selecionar}
                livre={livre} configurar={!previa} substituir={substituir} />}
            {!previa && tabela !== grupo[0] && <label className="ms-marca">
                <input type="checkbox" checked={!!tabela.oculta} onChange={e => mudar({ oculta: e.target.checked })} />
                Ocultar esta tabela até o mestre liberar
            </label>}
            {pessoal && <button className="ms-secundario" onClick={() => {
                setEdicao(preencher ? tabela.id : null);
            }}>{preencher ? "Editar estrutura da tabela" : "Preencher tabela"}</button>}
            <section className="base-secao" key={tabela.id}>
                {tipo === "status" ? <BarrasModelo tabela={tabela} mudar={mudarRecursos} previa={preencher} />
                    : <Editor titulo={titulo} modelo={!preencher} configurar={!preencher}
                        valores={tabela.valores} regras={tabela.regras} setRegras={setRegras}
                        filtro={filtro[tabela.id]} filtrar={valor => filtrar({ ...filtro, [tabela.id]: valor })}
                        setValores={valor => mudar({ valores: typeof valor === "function" ? valor(tabela.valores) : valor })} />}
                {preencher && equipamentos && tipo === "inventario" && tabela.valores.map(item =>
                    <label className="ms-marca" key={item.id}><input type="checkbox" checked={!!item.equipado}
                        onChange={e => mudar({ valores: tabela.valores.map(i => i === item ? { ...i, equipado: e.target.checked } : i) })} />
                        Equipar · {item.nome}</label>)}
                {preencher ? <Respostas efeitos={tipo==="status" && tabela===grupo[0]} campos={campos} valores={tabela.respostas ?? {}}
                    atualizar={respostas => mudar({ respostas })} /> :
                    <section className="ms-extras">
                        <h3>Campos adicionais</h3>
                        <CamposModelo campos={campos}
                            sugestoes={tipo === "status" ? [["Defesa", "numero"], ["Movimento", "numero"]] : []}
                            atualizar={campos => setRegras({ ...tabela.regras, campos })} />
                    </section>}
            </section>
        </>
    );
}

export default function EditorModelo({ integrado, sistemaTeste, inicial, salvar, voltar, jogador = false, rascunho, salvo, gravarFicha, biblioteca = false, destino = "Campanha" }) {
    const deslize = useDeslize();
    const [modelo, setModelo] = useState(inicial);
    const [instancia, setInstancia] = useState(() => rascunho ?? (jogador ? instanciarModelo(inicial) : null));
    const [selecionada, setTipo] = useState("atributos");
    const nomeAba = nomeMaestrias(modelo);
    const abas = [...Object.entries({...abasFixas, myMaster:nomeAba}).filter(([id]) => id === "descri" || ativo(modelo,id)), ...visiveis(modelo).map(t => [t.id,t.nome || "Nova aba"])];
    const tipo = abas.some(([id]) => id === selecionada) ? selecionada : abas[0][0];
    const [ativas, setAtivas] = useState({});
    const [filtros, setFiltros] = useState({});
    const [mensagem, setMensagem] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [alterado, setAlterado] = useState(false);
    const [acao, setAcao] = useState("");
    const dialogo = useRef(null);
    const previa = !!instancia;
    const aviso = previa && instancia.grupos.atributos.find(t =>
        t.valores.some(a => a.valor === "" || a.valor < 0 ||
            (t.regras.maxAtributo != null && Number(a.valor) > t.regras.maxAtributo)));

    if (gravarFicha && !biblioteca && JSON.stringify(inicial.grupos) !== JSON.stringify(modelo.grupos)) {
        setModelo(inicial);
        setInstancia(sincronizarTabelas(inicial, instancia, salvo));
        setMensagem("O mestre alterou as tabelas disponíveis.");
    }

    const aba = modelo.abas.find(item => item.id === tipo);
    const grupos = instancia?.grupos ?? modelo.grupos;

    function mudar(dados) {
        setModelo(prev => ({ ...prev, ...dados }));
        setAlterado(true);
        setMensagem("");
    }

    function atualizar(dados) {
        if (gravarFicha) { setAlterado(true); setMensagem(""); }
        setInstancia(prev => ({ ...prev, ...dados }));
    }

    function confirmar(operacao) {
        setAcao(operacao);
        dialogo.current.showModal();
    }

    function validar() {
        const erro = validarModelo(modelo);
        setMensagem(erro);
        return !erro;
    }

    function alternar() {
        if (!previa && !validar()) return;
        setInstancia(previa ? null : instanciarModelo(modelo));
        setFiltros({});
    }

    async function gravar() {
        if (!modelo.nome.trim()) return setMensagem("Dê um nome ao modelo antes de salvar.");
        if (!validar()) return;
        try {
            setSalvando(true);
            const resultado = await salvar({ ...modelo, nome: modelo.nome.trim() });
            setAlterado(false);
            setMensagem(resultado);
        } catch {
            setMensagem("Não foi possível salvar. Confira os dados e tente novamente.");
        } finally { setSalvando(false); }
    }

    async function salvarNaMesa() {

        if (Number(instancia.personagem.idade) < 0) return setMensagem("Confira a idade do personagem.");
        const erro = validarModelo({ ...modelo, grupos });
        if (erro) return setMensagem(erro);
        setSalvando(true);
        try {
            await gravarFicha(instancia);
        } catch (e) {
            setMensagem(e.code === "P0001" ? e.message : "Não foi possível salvar a ficha. Confira os valores e a conexão.");
        } finally { setSalvando(false); }
    }

    function adicionarAba() {
        const nova = { id: crypto.randomUUID(), nome: "", repetir: true,
            campos: [campoNovo("Nome"), campoNovo("Descrição", "longo")] };
        mudar({ abas: [...modelo.abas, nova], ativos: modelo.ativos && [...modelo.ativos,nova.id] });
        setTipo(nova.id);
    }

    return (
        <main className={"editor-ficha ms-editor" + (previa && modelo.ativos ? " pb" : "")}>
            <div className="editor-topo">
                <button disabled={salvando} className="editor-voltar" onClick={() => alterado ? confirmar("sair") : voltar()}>
                    <Icone nome="voltar" /> {gravarFicha ? destino : jogador ? "Fechar" : integrado ? "Voltar" : "Modelos"}
                </button>
                <h1>{gravarFicha ? ((salvo || (biblioteca && rascunho)) ? "Editar ficha" : "Criar ficha") : previa ? "Prévia do jogador" : "Editor de modelo"}</h1>
            </div>
            <div inert={salvando} className="ms-comandos">
                {gravarFicha ? <>
                    <p>{modelo.nome} · {biblioteca ? "Cópia da biblioteca" : "O mestre terá acesso à ficha completa."}</p>
                    <button onClick={salvarNaMesa} disabled={salvando}>{salvando ? "Salvando…" : "Salvar ficha"}</button>
                </> : previa ? <p>Os dados de teste serão descartados ao fechar a prévia.</p> :
                    <label>Nome do modelo
                        <input maxLength={60} value={modelo.nome} placeholder="Ex. Crônicas de Eldora"
                            onChange={e => mudar({ nome: e.target.value })} />
                    </label>}
                {!previa && <Ajuda tema="Ficha"/>}
                {!jogador && <button className="ms-secundario" onClick={alternar}>{previa ? "Voltar ao editor" : "Ver como jogador"}</button>}
                {!previa && <button disabled={salvando} onClick={gravar}>{integrado ? "Aplicar ficha" : "Salvar modelo"}</button>}
            </div>
            {!previa && modelo.ativos && <details className="st-modulos">
                <summary>Módulos da ficha</summary>
                <p>Nome, foto e descrição ficam sempre disponíveis. Desmarcar um módulo <strong>preserva seus campos</strong>.</p>
                <div className="pb-lista">
                    {Object.entries({ ...modulos, myMaster:nomeAba, ...Object.fromEntries(modelo.abas.map(a => [a.id, a.nome || "Nova aba"])) })
                        .filter(([id]) => !modulos[id] || !["habilidades","notas","magias","condicoes","resistencias","moedas","companheiros","reputacao","talentos","missoes"].includes(id) || modelo.abas.some(a=>a.id===id))
                        .map(([id,nome]) => <label key={id} className="ms-marca">
                            <input type="checkbox" checked={ativo(modelo,id)} disabled={id==="equipamentos" && !ativo(modelo,"inventario")}
                                onChange={e => mudar({ ativos: e.target.checked ? [...modelo.ativos,id] :
                                    modelo.ativos.filter(a=>a!==id && !(id==="inventario" && a==="equipamentos")) })} />{nome}
                        </label>)}
                </div>
            </details>}
            {!previa && <div inert={salvando} className="guia-titulo ms-permissao">
                <label className="ms-marca">
                <input type="checkbox" checked={!!modelo.livre} onChange={e => mudar({ livre: e.target.checked })} />
                Permitir que jogadores criem e gerenciem suas próprias tabelas em todas as seções
                </label>
                <Ajuda tema="tabelas" texto="Entender tabelas"/>
            </div>}
            {aviso && <p className="ms-aviso" role="alert">Confira os atributos de {aviso.nome}.
                {aviso.regras.maxAtributo == null ? " O mínimo é 0." : " Use valores entre 0 e " + aviso.regras.maxAtributo + "."}</p>}
            {mensagem && <p role="status" className="ms-aviso">{mensagem}</p>}
            <Testes salvo={salvo} sistema={previa && sistemaTeste && {...sistemaTeste, modelo}} instancia={instancia}
                simular={gravarFicha ? null : atualizar} editando={!!gravarFicha} salvando={salvando}
                vincular={vinculos => atualizar({ vinculos })}>
            <div inert={salvando} key={previa ? "previa" : "editor"} className={previa && modelo.ativos ? "pb-folha" : "ficha-card-create"}>
                <aside className={previa && modelo.ativos ? undefined : "ms-lateral"}>
                    {previa ? <>
                        <Identidade salvo={salvo} modelo={modelo} instancia={instancia} atualizar={atualizar} />

                    </> : <>
                        <h2>Personagem</h2>
                        <p>O jogador pode preencher <strong>os campos que desejar</strong>. A descrição tem uma aba própria.</p>
                        <h3>Campos opcionais</h3>
                        <CamposModelo pessoais campos={modelo.campos} sugestoes={[[ "Classe" ], ["Raça"], ["Nível", "numero"], ["Experiência", "numero"]]}
                            atualizar={campos => mudar({ campos })} />
                    </>}
                </aside>
                <div className={previa && modelo.ativos ? "ficha-base pb-corpo" : "ficha-geral ficha-base"}>
                    <nav className="ficha-abas" ref={deslize} aria-label="Abas do modelo">
                        {abas.map(([id, nome]) =>
                            <button key={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}
                        {!previa && <button onClick={adicionarAba}><Icone nome="mais" /> Aba</button>}
                    </nav>
                    {!previa && tipo==="myMaster" && <label className="ms-nome-maestrias">
                        Nome da aba
                        <input maxLength={32} placeholder="Maestrias" value={modelo.nomeMaestrias ?? "Maestrias"}
                            onChange={e=>mudar({nomeMaestrias:e.target.value})}
                            onBlur={()=>{if(modelo.nomeMaestrias!=null && modelo.nomeMaestrias!==nomeAba) mudar({nomeMaestrias:nomeAba})}}/>
                    </label>}
                    {!previa && tipo !== "descri" && <Ajuda nomeAba={nomeAba} tema={aba ? "campos" : tipo} texto={aba ? "Como criar campos?" : "Entenda esta aba"}/>}
                    {tipo === "descri" ? (
                        <Descricao texto={instancia?.personagem.descri}
                            alterar={previa ? descri => atualizar({ personagem: { ...instancia.personagem, descri } }) : undefined} />
                    ) : aba ? <AbaPersonalizada aba={aba} instancia={instancia} atualizar={atualizar}
                        excluir={() => confirmar("aba")}
                        mudar={dados => mudar({ abas: modelo.abas.map(a => a === aba ? { ...a, ...dados } : a) })} /> :
                        <Secao titulo={tipo==="myMaster"?nomeAba:undefined} equipamentos={modelo.ativos?.includes("equipamentos")} livre={previa && !!modelo.livre} key={tipo} tipo={tipo} grupo={grupos[tipo]} previa={previa}
                            filtro={filtros} filtrar={setFiltros} atual={ativas[tipo]}
                            selecionar={id => setAtivas({ ...ativas, [tipo]: id })}
                            substituir={lista => (previa ? atualizar : mudar)({ grupos: { ...grupos, [tipo]: lista } })} />}
                    {previa && <ResumoJogador nomeAba={nomeAba} secoes={["myMaster","status"].filter(id=>ativo(modelo,id))} grupos={grupos} ativas={ativas} setAtivas={setAtivas} abrir={setTipo} />}
                </div>
            </div>
            </Testes>
            <dialog ref={dialogo} className="convites-modal" aria-labelledby="ms-confirmar">
                <h2 id="ms-confirmar">{acao === "sair" ? "Descartar alterações?" : "Excluir esta aba e seus campos?"}</h2>
                <div className="convites-acoes">
                    <button onClick={() => dialogo.current.close()}>Cancelar</button>
                    <button onClick={() => {
                        dialogo.current.close();
                        if (acao === "sair") return voltar();
                        mudar({ abas: modelo.abas.filter(a => a !== aba) });
                        setTipo("atributos");
                    }}>{acao === "sair" ? "Descartar" : "Excluir aba"}</button>
                </div>
            </dialog>
        </main>
    );
}
