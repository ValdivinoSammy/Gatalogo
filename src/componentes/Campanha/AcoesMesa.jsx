import OpcoesFicha from "../Sistema/OpcoesFicha.jsx";
import Ajuda from "../Sistema/Ajuda.jsx";
import { useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";
import { ativo, camposRegra, visiveis } from "../Sistema/motor.js";
import { tipos } from "./Dados/rolagens.js";
import Resultado from "./Dados/Resultado.jsx";
import Segurar from "../Segurar.jsx";

function descrever(a) {
    if (a.tipo === "troca") return a.de + " → " + (a.para || "Sem escolha");
    return (
        a.qtd +
        "D" +
        a.dado +
        " · Modificador " +
        a.bonus +
        " · Custo " +
        a.custo +
        " de " +
        a.recurso +
        " · Recarga " +
        a.recarga +
        " · Limite " +
        (a.limite || "livre")
    );
}

export default function AcoesMesa({ sala, config, mesa, mestre, atualizar }) {
    const { modelo, parametros, acoes = [], efeitos = [], combate } = config;
    const [ocupado, setOcupado] = useState(false);
    const [erro, avisar] = useState("");
    const [rolagem, mostrar] = useState(null);
    const [editar, corrigir] = useState(null);
    const fichas = mesa.filter((f) => f.dados.grupos && (mestre || f.minha));
    const nomes = Object.fromEntries(fichas.map((f) => [f.id, f.dados.personagemInfos.nome || "Personagem"]));
    const campos = camposRegra(modelo);
    const p = parametros.permissoes || {};
    const modulos = visiveis(modelo).filter((t) =>
        ["habilidades", "magias"].includes(t.id)
            ? p[t.id]
            : p.personalizadas &&
              ![
                  "companheiros",
                  "condicoes",
                  "moedas",
                  "missoes",
                  "notas",
                  "talentos",
                  "resistencias",
                  "reputacao",
              ].includes(t.id),
    );
    if (p.equipamentos && ativo(modelo, "equipamentos"))
        modulos.push({ id: "equipamentos", nome: "Equipamentos" });
    const recursos = [{ id: "PV", nome: "Vida" }, ...(modelo.grupos.status[0].regras.barras || [])];
    const eventos = {
        passivo: "Bônus contínuo",
        rodada: "Início da rodada",
        ...(!parametros.mecanica.soRodadas && { turno: "Início do turno", fimTurno: "Fim do turno" }),
    };
    const pedidos = acoes.filter((a) => a.estado === "pendente").length;
    const criar = p.ativar && modulos.length && fichas.some((f) => f.minha);
    if (!fichas.length || (!mestre && !criar && !acoes.length)) return null;

    async function executar(comando, ficha, payload) {
        if (ocupado) return;
        setOcupado(true);
        avisar("");
        try {
            const res = await resultado(obterCliente().rpc("acao_mesa", { sala, comando, ficha, payload }));
            if (comando === "usar") mostrar(res);
            await atualizar();
            window.dispatchEvent(new Event("gatalogo:convites"));
            return true;
        } catch (e) {
            avisar(e.message);
        } finally {
            setOcupado(false);
        }
    }

    async function salvar(e, comando) {
        e.preventDefault();
        const form = e.currentTarget;
        const { ficha, ...dados } = Object.fromEntries(new FormData(form));
        if (comando === "criar") {
            dados.tipo = ["equipamentos", "habilidades", "magias"].includes(dados.modulo)
                ? dados.modulo
                : "personalizadas";
            for (const k of ["dado", "qtd", "bonus", "custo", "recarga", "limite"])
                dados[k] = Number(dados[k]);
            if (editar) dados.substituir = editar.id;
        }
        if (await executar(comando, ficha, dados)) {
            form.reset();
            corrigir(null);
        }
    }
    const inicial = editar?.dados || {};
    return (
        <details className="cp-painel">
            <summary>Ações da mesa {pedidos > 0 && " · " + pedidos + " pendente(s)"}</summary>
            <fieldset className="st-pilha" disabled={ocupado}>
                {mestre && (
                    <details>
                        <summary>Efeitos individuais</summary>
                        <form className="st-pilha" onSubmit={(e) => salvar(e, "efeito")}>
                            <div className="st-grade">
                                <label>
                                    Personagem
                                    <select name="ficha">
                                        {fichas.map((f) => (
                                            <option key={f.id} value={f.id}>
                                                {nomes[f.id]}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Efeito
                                    <input name="nome" required placeholder="Maldição do abismo" />
                                </label>
                                {parametros.mecanica.combate && (
                                    <label>
                                        Quando aplicar
                                        <select name="evento">
                                            {Object.entries(eventos).map(([id, n]) => (
                                                <option key={id} value={id}>
                                                    {n}
                                                </option>
                                            ))}
                                        </select>
                                    </label>
                                )}
                                <label>
                                    Aplicar em
                                    <select name="alvo" required>
                                        <OpcoesFicha modelo={modelo} lista={campos}/>
                                    </select>
                                </label>
                                <label>
                                    Modificador
                                    <input type="number" name="valor" required defaultValue={2} />
                                </label>
                                <label>
                                    Rodadas (0 = contínuo)
                                    <input type="number" name="rodadas" min="0" defaultValue="0" />
                                </label>
                                <label>
                                    Visibilidade
                                    <select name="vis">
                                        <option value="publica">Pública</option>
                                        <option value="parcial">Somente efeito</option>
                                        <option value="secreta">Secreta</option>
                                    </select>
                                </label>
                            </div>
                            <details>
                                <summary>Condição opcional</summary>
                                <p>
                                    Por exemplo, escolha Vida (%), “até” e 30 para ativar o efeito com 30% de
                                    vida ou menos.
                                </p>
                                <div className="st-grade">
                                    <label>
                                        Verificar
                                        <select name="campo">
                                            <option value="">Sempre</option>
                                            <option value="vida%">Vida (%)</option>
                                            <OpcoesFicha modelo={modelo} lista={campos}/>
                                        </select>
                                    </label>
                                    <label>
                                        Comparação
                                        <select name="op">
                                            <option value="<=">Até</option>
                                            <option value=">=">Pelo menos</option>
                                            <option value="=">Igual a</option>
                                        </select>
                                    </label>
                                    <label>
                                        Valor
                                        <input name="limiar" type="number" defaultValue="30" required />
                                    </label>
                                </div>
                            </details>
                            <small>
                                O <Ajuda termo tema="mesa" passo="continuo" texto="bônus contínuo"/> preserva o valor original. Efeitos por rodada ou turno
                                alteram a ficha a cada ativação. Em <Ajuda termo tema="mesa" passo="visibilidade" texto="segredo"/>, o efeito fica oculto, mas o
                                resultado pode revelar a mudança.
                            </small>
                            <button>Aplicar efeito</button>
                        </form>
                        {efeitos.map((x) => (
                            <div key={x.id} className="st-acoes">
                                <b>
                                    {nomes[x.ficha]} · {x.nome}
                                </b>
                                {eventos[x.evento]} · {campos[x.alvo]} {x.valor} ·{" "}
                                {x.restante ? x.restante + " rod." : "Sem prazo"}
                                <button
                                    data-tom="perigo"
                                    onClick={() => executar("retirar", x.ficha, { id: x.id })}
                                >
                                    Retirar
                                </button>
                            </div>
                        ))}
                    </details>
                )}
                {!!criar && (
                    <details key={editar?.id || "novo"} open={!!editar}>
                        <summary>{editar ? "Revisar automação" : "Adicionar automação"}</summary>
                        <form className="st-pilha" onSubmit={(e) => salvar(e, "criar")}>
                            <div className="st-grade">
                                <label>
                                    Ficha
                                    <select name="ficha" defaultValue={editar?.personagem_id}>
                                        {fichas
                                            .filter((f) => f.minha)
                                            .map((f) => (
                                                <option key={f.id} value={f.id}>
                                                    {nomes[f.id]}
                                                </option>
                                            ))}
                                    </select>
                                </label>
                                <label>
                                    Módulo
                                    <select name="modulo" defaultValue={inicial.modulo}>
                                        {modulos.map((x) => (
                                            <option key={x.id} value={x.id}>
                                                {x.nome}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Nome
                                    <input
                                        name="nome"
                                        defaultValue={inicial.nome}
                                        required
                                        placeholder="Lança flamejante"
                                    />
                                </label>
                                <label>
                                    Recurso
                                    <select name="recurso" defaultValue={inicial.recurso}>
                                        {recursos.map((x) => (
                                            <option key={x.id} value={x.id}>
                                                {x.nome}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label>
                                    Dado
                                    <select name="dado" defaultValue={inicial.dado || 20}>
                                        {tipos.map((x) => (
                                            <option key={x} value={x}>
                                                D{x}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                {Object.entries({
                                    qtd: "Quantidade",
                                    bonus: "Modificador",
                                    custo: "Custo (negativo para cura)",
                                    recarga: "Recarga em rodadas",
                                    limite: "Usos por combate (0 = livre)",
                                }).map(([k, v]) => (
                                    <label key={k}>
                                        {v}
                                        <input
                                            name={k}
                                            type="number"
                                            required
                                            min={
                                                k === "qtd"
                                                    ? 1
                                                    : ["recarga", "limite"].includes(k)
                                                      ? 0
                                                      : undefined
                                            }
                                            defaultValue={inicial[k] ?? (k === "qtd" ? 1 : 0)}
                                        />
                                    </label>
                                ))}
                            </div>
                            <small>
                                {p.aprovar
                                    ? "A automação precisa de aprovação."
                                    : "Cura e bônus positivos exigem aprovação."}{" "}
                                Cada uso desconta o custo e inicia a <Ajuda termo tema="mesa" passo="recarga" texto="recarga"/> configurada.
                            </small>
                            <button>Salvar automação</button>
                            {editar && (
                                <button type="button" onClick={() => corrigir(null)}>
                                    Cancelar
                                </button>
                            )}
                        </form>
                    </details>
                )}
                {acoes.map((a) => {
                    const ficha = a.personagem_id,
                        minha = fichas.some((f) => f.id === ficha && f.minha),
                        d = a.dados;
                    const espera = a.disponivel - combate.rodada;
                    return (
                        <section className="st-pilha" key={a.id}>
                            <b>
                                {nomes[ficha]} · {d.nome} · {a.estado}
                            </b>
                            <small>{descrever(d)}</small>
                            {a.mensagem && <p>{a.mensagem}</p>}
                            {mestre && a.estado === "pendente" && (
                                <form
                                    className="st-acoes"
                                    onSubmit={(e) => {
                                        e.preventDefault();
                                        executar(e.nativeEvent.submitter.value, ficha, {
                                            id: a.id,
                                            comentario: e.target.elements.comentario.value,
                                        });
                                    }}
                                >
                                    <input name="comentario" placeholder="Comentário para o jogador" />
                                    <button value="aprovar" data-tom="sucesso">
                                        Aprovar
                                    </button>
                                    <button value="revisar">Pedir ajustes</button>
                                    <button value="recusar" data-tom="perigo">
                                        Recusar
                                    </button>
                                </form>
                            )}
                            <div className="st-acoes">
                                {minha && d.tipo !== "troca" && (
                                    <>
                                        {a.estado === "aprovada" && (
                                            <button
                                                disabled={espera > 0 || (d.limite > 0 && a.usos >= d.limite)}
                                                onClick={() => executar("usar", ficha, { id: a.id })}
                                            >
                                                {espera > 0
                                                    ? "Recarga · " + espera + " rodada(s)"
                                                    : "Usar " + d.nome}
                                            </button>
                                        )}
                                        <button data-tom="info" onClick={() => corrigir(a)}>
                                            Editar
                                        </button>
                                    </>
                                )}
                                <Segurar confirmar={() => executar("excluir", ficha, { id: a.id })} />
                            </div>
                        </section>
                    );
                })}
                {erro && <p role="alert">{erro}</p>}
            </fieldset>
            {rolagem && <Resultado resultado={rolagem} fechar={() => mostrar(null)} />}
        </details>
    );
}
