import { useMemo, useState } from "react";
import { bancoDeFichas, mensagemBanco } from "../services/banco.js";

import { FichaContext } from "./FichaContext.jsx";

function atributosPadrao(itens = [], quantidade = 5) {
    return Array.from({ length: quantidade }, (_, i) => itens[i] ?? { nome: "Atributo " + (i + 1), valor: 1 });
}

function maestriasPadrao(itens = [], quantidade = 3) {
    return Array.from({ length: quantidade }, (_, i) => itens[i] ?? { nome: "Maestria " + (i + 1), bonus: 5, id: i + 1 });
}

export function FichaProvider(props) {
    const banco = useMemo(() => bancoDeFichas(props.dono), [props.dono]);
    const [erroSalvar, setErroSalvar] = useState("");
    const [salvando, setSalvando] = useState(false);
    // ---------atributos-----
    const [atributos, setAtributos] = useState(atributosPadrao);
    const numberAtributos = atributos.length;
    function setNumberAtributos(n) {
        setAtributos(itens => atributosPadrao(itens, Math.min(9, Math.max(3, n))));
    }
    const [editAtributos, seteditAtributos] = useState(false);
    // -----maestrias----
    const [myMaster, setmyMaster] = useState(maestriasPadrao);
    const numberDeMaster = myMaster.length;
    function setnumberDeMaster(n) {
        setmyMaster(itens => maestriasPadrao(itens, n));
    }
    // ----status----
    const [status, setStatus] = useState({ "PV": 12, "PVMAX": 12, "MMS": 8, "MMSMAX": 8, "MMSCOLOR": "blue", "DEF": 10, "MOV": 9 });
    // ----inventario----
    const [inventario, setInventario] = useState([]);
    const numberItens = inventario.length;
    function setnumberItens(quantidade) {
        setInventario(itens => Array.from({ length: quantidade }, (_, indice) =>
            itens[indice] ?? { id: indice + 1, nome: "Item " + (indice + 1), quantidade: 1, peso: 0.5 }
        ));
    }
    // -----foto da ficha----
    const [personagemImg, setpersoangemImg] = useState();
    const [personagemInfos, setpersonagemInfos] = useState({ nome: "Nome", idade: 0, cr: "Guerreiro/Humano", exp: 0, descri: "Sobre seu personagem." });
    // -----ficha em edição-----
    const [fichaEmEdicao, setFichaEmEdicao] = useState(null);

    function alterarMaster(id, NouB, novoValor) {
        setmyMaster(prev => prev.map(obj => obj.id === id ? { ...obj, [NouB ? "nome" : "bonus"]: novoValor } : obj))
    }

    function pesoTotal() {
        let peso = 0;
        inventario.forEach(item => {
            peso += (item.quantidade * item.peso);
        })
        return peso;
    }

    function resetarFicha() {
        setErroSalvar("");
        setAtributos(atributosPadrao());
        seteditAtributos(false);
        setmyMaster(maestriasPadrao());
        setStatus({ "PV": 12, "PVMAX": 12, "MMS": 8, "MMSMAX": 8, "MMSCOLOR": "blue", "DEF": 10, "MOV": 9 })
        setInventario([]);
        setpersoangemImg(undefined);
        setpersonagemInfos({ nome: "Nome", idade: 0, cr: "Guerreiro/Humano", exp: 0, descri: "Sobre seu personagem." })
        setFichaEmEdicao(null)
    }

    function iniciarEdicao(ficha) {
        setErroSalvar("");
        setFichaEmEdicao(ficha);
        setpersonagemInfos(ficha.personagemInfos);
        setpersoangemImg(ficha.personagemImg);
        setStatus(ficha.status);
        setAtributos(atributosPadrao(ficha.atributos, ficha.numberAtributos ?? ficha.atributos?.length));
        setmyMaster(maestriasPadrao(ficha.myMaster, ficha.numberDeMaster ?? ficha.myMaster?.length));
        setInventario(ficha.inventario);
        seteditAtributos(false);
    }

    async function salvarFichaAtual(f) {
        if (salvando) return false;
        setSalvando(true);
        setErroSalvar("");
        const ficha = {
            ...fichaEmEdicao,
            id: fichaEmEdicao?.id ?? crypto.randomUUID(),
            atualizadaEm: Date.now(),
            favoritar: f,
            arquivar: fichaEmEdicao?.arquivar ?? false,
            personagemInfos,
            personagemImg,
            status,
            atributos,
            numberAtributos,
            myMaster,
            numberDeMaster,
            inventario,
            numberItens,
        };
        try {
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
        <FichaContext.Provider value={{ banco, erroSalvar, salvando, fichaEmEdicao, resetarFicha, iniciarEdicao, salvarFichaAtual, pesoTotal, alterarMaster, myMaster, setmyMaster, numberDeMaster, setnumberDeMaster, inventario, setInventario, numberItens, setnumberItens, editAtributos, seteditAtributos, atributos, setAtributos, numberAtributos, setNumberAtributos, personagemImg, setpersoangemImg, status, setStatus, personagemInfos, setpersonagemInfos }}>
            {props.children}
        </FichaContext.Provider>
    )
}
