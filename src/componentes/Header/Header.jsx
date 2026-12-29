import Sino from './Sino.jsx';
import { useContext } from 'react';
import { MenuContext } from '../../contexts/MenuContext';
import Menu from './componentesHeader/Menu';
import './header.css';


export default function Header({ usuario, foto }) {
    const {setConteudoAtual, setselectedAtual} = useContext(MenuContext);

    function hiddenAndShow(e) {
        let menu = document.getElementsByClassName("menu")[0];
        if(e === "show"){ menu.classList.add("entrando"); menu.classList.remove("d-n")}
        else if(e === "hidden"){ menu.classList.remove("entrando"); menu.classList.add("d-n")}
    }

    return (
        <header className='header'>
            <div className='title-logo'><h1 onClick={()=>{ setConteudoAtual("Inicio"); setselectedAtual("Inicio")}} className='gatologo'> Gatálogo</h1></div>
            <div className='menu d-n'>
                <Menu imagem={foto} usuario={usuario} fecharMenu={() => hiddenAndShow("hidden")} />
                <button className='btn-menu-close' onClick={()=> hiddenAndShow("hidden")}>❌</button>
            </div>
            <Sino key={usuario?.id} usuarioId={usuario?.id} />
            <button onClick={() =>hiddenAndShow("show")} className='btn-menu'>☰</button>
        </header>
    )
}