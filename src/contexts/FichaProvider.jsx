import { useMemo, useState } from "react";
import { bancoDeFichas, mensagemBanco } from "../services/banco.js";
import { abrirTabelas, erroTabelas, salvarTabelas } from "../services/tabelasFicha.js";
import { FichaContext } from "./FichaContext.jsx";

const informacoes = { nome: "", idade: 0, descri: "" };

export function FichaProvider({ dono, children }) {
    const banco = useMemo(() => bancoDeFichas(dono), [dono]);
    const [erroSalvar, setErroSalvar] = useState("");
    const [validando, setValidando] = useState(false);
    const [salvando, setSalvando] = useState(false);
    const [grupos, setGrupos] = useState(abrirTabelas);
    const [personagemImg, setpersoangemImg] = useState();
    const [personagemInfos, setpersonagemInfos] = useState(informacoes);
    const [fichaEmEdicao, setFichaEmEdicao] = useState(null);

    function iniciarEdicao(ficha) {
        setErroSalvar("");
        setValidando(false);
        setFichaEmEdicao(ficha);
        setpersonagemInfos(ficha?.personagemInfos ?? informacoes);
        setpersoangemImg(ficha?.personagemImg);
        setGrupos(abrirTabelas(ficha));
    }

    function resetarFicha() {
        iniciarEdicao(null);
    }

    const erroCampos = personagemInfos.nome?.trim() ? erroTabelas(grupos) : "Preencha o nome do personagem.";

    async function salvarFichaAtual(favoritar) {
        if (salvando) return false;
        setValidando(true);
        if (erroCampos) return false;
        setSalvando(true);
        setErroSalvar("");
        try {
            const ficha = {
                ...fichaEmEdicao,
                id: fichaEmEdicao?.id ?? crypto.randomUUID(),
                atualizadaEm: Date.now(),
                favoritar,
                arquivar: fichaEmEdicao?.arquivar ?? false,
                personagemInfos,
                personagemImg,
                ...salvarTabelas(grupos),
            };
            await banco.salvarFicha(ficha, fichaEmEdicao !== null);
            resetarFicha();
            return true;
        } catch (erro) {
            setErroSalvar(mensagemBanco(erro));
            return false;
        } finally {
            setSalvando(false);
        }
    }

    return (
        <FichaContext.Provider value={{
            banco, erroSalvar: (validando && erroCampos) || erroSalvar, salvando,
            fichaEmEdicao, resetarFicha, iniciarEdicao, salvarFichaAtual,
            grupos, setGrupos, personagemImg, setpersoangemImg, personagemInfos, setpersonagemInfos,
        }}>
            {children}
        </FichaContext.Provider>
    );
}
