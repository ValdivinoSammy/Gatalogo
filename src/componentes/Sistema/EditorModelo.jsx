import { useDeslize } from "../movimento.js";
import { sincronizarTabelas } from "../../services/personagens.js";
import "./sistemas.css";
import ResumoJogador from "../Ficha/compsFicha/compsFichaCriação/ResumoJogador.jsx";
import Descricao from "../Ficha/compsFicha/compsFichaCriação/Descricao.jsx";
import { useRef, useState } from "react";
import { abasFixas } from "../../services/tabelasFicha.js";
import { campoNovo, instanciarModelo, validarModelo } from "../../services/modelos.js";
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

function Identidade({ instancia, atualizar }) {
    const { personagem } = instancia;
    function mudar(chave, valor) {
        atualizar({ personagem: { ...personagem, [chave]: valor } });
    }
    return (
        <div className="ms-identidade">
            <label className="ms-foto">
                <Foto arquivo={personagem.foto} alt="" />
                Escolher foto
                <input type="file" accept="image/*" onChange={e => mudar("foto", e.target.files[0])} />
            </label>
            <label>Nome<input maxLength={30} value={personagem.nome} onChange={e => mudar("nome", e.target.value)} /></label>
            <label>Idade<input type="number" min={0} value={personagem.idade} onChange={e => mudar("idade", e.target.value)} /></label>
        </div>
    );
}

function Secao({ livre, tipo, grupo, substituir, previa, atual, selecionar, filtro, filtrar }) {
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
            <Tabelas tipo={tipo} tabelas={grupo} atual={tabela} selecionar={selecionar}
                livre={livre} configurar={!previa} substituir={substituir} />
            {!previa && tabela !== grupo[0] && <label className="ms-marca">
                <input type="checkbox" checked={!!tabela.oculta} onChange={e => mudar({ oculta: e.target.checked })} />
                Ocultar esta tabela até o mestre liberar
            </label>}
            {pessoal && <button className="ms-secundario" onClick={() => {
                setEdicao(preencher ? tabela.id : null);
            }}>{preencher ? "Editar estrutura da tabela" : "Preencher tabela"}</button>}
            <section className="base-secao" key={tabela.id}>
                {tipo === "status" ? <BarrasModelo tabela={tabela} mudar={mudarRecursos} previa={preencher} />
                    : <Editor modelo={!preencher} configurar={!preencher}
                        valores={tabela.valores} regras={tabela.regras} setRegras={setRegras}
                        filtro={filtro[tabela.id]} filtrar={valor => filtrar({ ...filtro, [tabela.id]: valor })}
                        setValores={valor => mudar({ valores: typeof valor === "function" ? valor(tabela.valores) : valor })} />}
                {preencher ? <Respostas campos={campos} valores={tabela.respostas ?? {}}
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

export default function EditorModelo({ inicial, salvar, voltar, jogador = false, rascunho, salvo, gravarFicha, biblioteca = false, destino = "Campanha" }) {
    const deslize = useDeslize();
    const [modelo, setModelo] = useState(inicial);
    const [instancia, setInstancia] = useState(() => rascunho ?? (jogador ? instanciarModelo(inicial) : null));
    const [tipo, setTipo] = useState("atributos");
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
        if (!instancia.personagem.nome.trim()) return setMensagem("Dê um nome ao personagem.");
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
        mudar({ abas: [...modelo.abas, nova] });
        setTipo(nova.id);
    }

    return (
        <main className="editor-ficha ms-editor">
            <div className="editor-topo">
                <button disabled={salvando} className="editor-voltar" onClick={() => alterado ? confirmar("sair") : voltar()}>
                    <Icone nome="voltar" /> {gravarFicha ? destino : jogador ? "Fechar" : "Modelos"}
                </button>
                <h1>{gravarFicha ? (rascunho ? "Editar ficha" : "Criar ficha") : previa ? "Prévia do jogador" : "Editor de modelo"}</h1>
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
                {!jogador && <button className="ms-secundario" onClick={alternar}>{previa ? "Voltar ao editor" : "Ver como jogador"}</button>}
                {!previa && <button disabled={salvando} onClick={gravar}>Salvar modelo</button>}
            </div>
            {!previa && <label inert={salvando} className="ms-marca ms-permissao">
                <input type="checkbox" checked={!!modelo.livre} onChange={e => mudar({ livre: e.target.checked })} />
                Permitir que jogadores criem e gerenciem suas próprias tabelas em todas as seções
            </label>}
            {aviso && <p className="ms-aviso" role="alert">Confira os atributos de {aviso.nome}.
                {aviso.regras.maxAtributo == null ? " O mínimo é 0." : " Use valores entre 0 e " + aviso.regras.maxAtributo + "."}</p>}
            {mensagem && <p role="status" className="ms-aviso">{mensagem}</p>}
            <div inert={salvando} className="ficha-card-create">
                <aside className="ms-lateral">
                    {previa ? <>
                        <Identidade instancia={instancia} atualizar={atualizar} />
                        <Respostas campos={modelo.campos} valores={instancia.respostas}
                            atualizar={respostas => atualizar({ respostas })} />
                    </> : <>
                        <h2>Personagem</h2>
                        <p>O jogador preenche a foto, o nome e a idade. A descrição tem uma aba própria.</p>
                        <h3>Campos opcionais</h3>
                        <CamposModelo campos={modelo.campos} sugestoes={[[ "Classe" ], ["Raça"], ["Nível", "numero"], ["Experiência", "numero"]]}
                            atualizar={campos => mudar({ campos })} />
                    </>}
                </aside>
                <div className="ficha-geral ficha-base">
                    <nav className="ficha-abas" ref={deslize} aria-label="Abas do modelo">
                        {[...Object.entries(abasFixas), ...modelo.abas.map(t => [t.id, t.nome || "Nova aba"])].map(([id, nome]) =>
                            <button key={id} aria-pressed={tipo === id} onClick={() => setTipo(id)}>{nome}</button>)}
                        {!previa && <button onClick={adicionarAba}><Icone nome="mais" /> Aba</button>}
                    </nav>
                    {tipo === "descri" ? (
                        <Descricao texto={instancia?.personagem.descri}
                            alterar={previa ? descri => atualizar({ personagem: { ...instancia.personagem, descri } }) : undefined} />
                    ) : aba ? <AbaPersonalizada aba={aba} instancia={instancia} atualizar={atualizar}
                        excluir={() => confirmar("aba")}
                        mudar={dados => mudar({ abas: modelo.abas.map(a => a === aba ? { ...a, ...dados } : a) })} /> :
                        <Secao livre={previa && !!modelo.livre} key={tipo} tipo={tipo} grupo={grupos[tipo]} previa={previa}
                            filtro={filtros} filtrar={setFiltros} atual={ativas[tipo]}
                            selecionar={id => setAtivas({ ...ativas, [tipo]: id })}
                            substituir={lista => (previa ? atualizar : mudar)({ grupos: { ...grupos, [tipo]: lista } })} />}
                    {previa && <ResumoJogador grupos={grupos} ativas={ativas} setAtivas={setAtivas} abrir={setTipo} />}
                </div>
            </div>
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
