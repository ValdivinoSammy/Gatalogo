import Icone from "../Icone.jsx";
import Tema from './Tema.jsx';
import Sino from './Sino.jsx';
import { useContext, useRef, useState, useEffect, useLayoutEffect } from 'react';
import { MenuContext } from '../../contexts/MenuContext';
import Menu from './componentesHeader/Menu';
import './header.css';


export default function Header({ usuario, foto, moderador }) {
    const {setConteudoAtual, setselectedAtual} = useContext(MenuContext);

    const [aberto, mostrar] = useState(false);
    const painel = useRef(null);
    const gatilho = useRef(null);
    useEffect(() => {
        const desktop = matchMedia("(min-width: 801px)");
        const fechar = () => mostrar(false);
        desktop.addEventListener("change", fechar);
        return () => desktop.removeEventListener("change", fechar);
    }, []);
    useLayoutEffect(() => {
        if (!aberto) return;
        painel.current.querySelector("button").focus({preventScroll:true});
        const escapar = e => {
            if (e.key === "Escape" && !e.defaultPrevented) {
                mostrar(false);
                gatilho.current.focus();
            }
        };
        window.addEventListener("keydown", escapar);
        return () => window.removeEventListener("keydown", escapar);
    }, [aberto]);
    function fechar() {
        mostrar(false);
        gatilho.current.focus();
    }
    function teclado(e) {
        if (!aberto) return;
        if (e.key !== "Tab") return;
        const botoes = painel.current.querySelectorAll("button,select");
        const primeiro = botoes[0], ultimo = botoes[botoes.length - 1];
        if (e.target === (e.shiftKey ? primeiro : ultimo)) {
            e.preventDefault();
            (e.shiftKey ? ultimo : primeiro).focus();
        }
    }

    return (
        <header className='header'>
            <div className='title-logo'><h1 onClick={()=>{ setConteudoAtual("Inicio"); setselectedAtual("Inicio")}} className='gatologo'> Gatálogo</h1></div>
            <div className="menu-fundo" data-aberto={aberto} onClick={fechar} />
            <div id="menu-site" className="menu" ref={painel} data-aberto={aberto} onKeyDown={teclado}>
                <button className="btn-menu-close" onClick={fechar} aria-label="Fechar menu"><Icone nome="fechar" tamanho={23}/></button>
                <Menu moderador={moderador} imagem={foto} usuario={usuario} fecharMenu={() => mostrar(false)} />
            </div>
            <div className="header-atalhos">
                <Tema />
                <Sino key={usuario?.id} usuarioId={usuario?.id} />
            </div>
            <button ref={gatilho} aria-controls="menu-site" aria-expanded={aberto} onClick={() => mostrar(true)} className='btn-menu' aria-label="Abrir menu"><Icone nome="menu" /></button>
        </header>
    )
}
