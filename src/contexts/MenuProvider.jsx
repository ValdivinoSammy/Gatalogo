import { useState } from "react";
import iconPerfil from "../assets/iconSparxie.jfif";
import logo from '../assets/Gatálogo LOGO/Gatálogo_ Logo.png';

import { MenuContext } from "./MenuContext.jsx";

export function MenuProvider(props) {
    const [conteudoAtual, setConteudoAtual] = useState("Inicio");
    const [perfilAberto, setPerfilAberto] = useState(false);
    const [selectedAtual, setselectedAtual] = useState("Inicio");

    return (
        <MenuContext.Provider value={{perfilAberto, setPerfilAberto, conteudoAtual, setConteudoAtual, selectedAtual, setselectedAtual, iconPerfil , logo}} >
            {props.children}
        </MenuContext.Provider>
    )
}