import { useContext, useState } from "react";
import Foto from "../../Foto.jsx";
import { MenuContext } from "../../../contexts/MenuContext";

export default function Menu({ fecharMenu, usuario, imagem }) {
    const { setPerfilAberto, setConteudoAtual, selectedAtual, setselectedAtual, iconPerfil } = useContext(MenuContext);
    
    const [fotoComErro, setFotoComErro] = useState(null);
    const foto = usuario?.user_metadata?.avatar_url || usuario?.user_metadata?.picture;
    const fotoPerfil = typeof foto === "string" && foto && foto !== fotoComErro ? foto : iconPerfil;

    function teste(e) {
        setConteudoAtual(e);
        fecharMenu();
    }

    return (
        <ul className='list-ul fs-0' >
            <div className="list-li">
                <h2 className="menu-title">MENU</h2>
                <li onClick={() => { setConteudoAtual("Inicio"); setselectedAtual("Inicio"); fecharMenu()}} className={selectedAtual === "Inicio" ? 'item-list selected': 'item-list' } key={1}>Inicio</li>
                <select defaultValue="" onChange={e=> {teste(e.target.value); e.target.value = ""; setselectedAtual("RPG") }} className={selectedAtual === "RPG" ? 'item-list redit-select selected rpg': 'item-list redit-select rpg' } key={2}>
                    <option value="" disabled hidden>RPG</option>
                    <option value={"Fichas"}>Fichas</option>
                    <option value={"Campanhas"}>Campanhas</option>
                </select>
                <select defaultValue="" onChange={e=> {teste(e.target.value); e.target.value = ""; setselectedAtual("Ferramentas") }} className={selectedAtual === "Ferramentas" ? 'item-list redit-select selected': 'item-list redit-select' } key={3} >
                    <option value="" disabled hidden>Ferramentas</option>
                    <option value={"Sistema"}>Sistema</option>
                </select>
            </div>
            <div className='item-list perfil'>
                <button
                    type="button"
                    className={usuario ? 'conta-atalho conta-atalho-avatar' : 'conta-atalho'}
                    aria-label={usuario ? 'Minha conta' : undefined}
                    aria-haspopup={usuario ? "dialog" : undefined}
                    aria-current={selectedAtual === "Conta" ? "page" : undefined}
                    onClick={() => {
                        if (usuario) {
                            setPerfilAberto(true);
                        } else {
                            setConteudoAtual("Conta");
                            setselectedAtual("Conta");
                        }
                        fecharMenu();
                    }}
                >
                    {usuario ? (
                        <Foto className="img-icon" arquivo={imagem} padrao={fotoPerfil} alt="" onError={() => setFotoComErro(foto)} />
                    ) : "Conta"}
                </button>
            </div>
        </ul>
    )
}