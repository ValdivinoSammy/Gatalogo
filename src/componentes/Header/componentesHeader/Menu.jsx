import { useContext, useLayoutEffect, useRef, useState } from "react";
import Foto from "../../Foto.jsx";
import { MenuContext } from "../../../contexts/MenuContext";

export default function Menu({ fecharMenu, usuario, imagem, moderador }) {
    const { setPerfilAberto, setConteudoAtual, selectedAtual, setselectedAtual, iconPerfil } = useContext(MenuContext);
    const [fotoComErro, setFotoComErro] = useState(null);
    const foto = usuario?.user_metadata?.avatar_url || usuario?.user_metadata?.picture;
    const fotoPerfil = typeof foto === "string" && foto && foto !== fotoComErro ? foto : iconPerfil;
    const nav = useRef(null);

    useLayoutEffect(() => {
        const grupo = nav.current;
        function posicionar() {
            const ativo = grupo.querySelector('[aria-current="page"]');
            if (!ativo || !ativo.offsetWidth) {
                grupo.style.removeProperty("--aba-largura");
                return;
            }
            grupo.style.setProperty("--aba-x", ativo.offsetLeft + "px");
            grupo.style.setProperty("--aba-y", ativo.offsetTop + ativo.offsetHeight - 3 + "px");
            grupo.style.setProperty("--aba-largura", ativo.offsetWidth + "px");
        }
        posicionar();
        const observador = new ResizeObserver(posicionar);
        for (const item of grupo.children) observador.observe(item);
        return () => observador.disconnect();
    }, [selectedAtual, moderador]);

    function navegar(pagina) {
        setConteudoAtual(pagina);
        setselectedAtual(["Campanhas", "Fichas"].includes(pagina) ? "RPG" : pagina);
        fecharMenu();
    }

    return (
        <div className="list-ul fs-0">
            <nav className="list-li" aria-label="Principal" ref={nav}>
                <h2 className="menu-title">MENU</h2>
                <button type="button" className="item-list" aria-current={selectedAtual === "Inicio" ? "page" : undefined}
                    onClick={() => navegar("Inicio")}>Início</button>
                <select defaultValue="" className="item-list redit-select rpg" aria-label="RPG"
                    aria-current={selectedAtual === "RPG" ? "page" : undefined}
                    onChange={e => { navegar(e.target.value); e.target.value = ""; }}>
                    <option value="" disabled hidden>RPG</option>
                    <option value="Fichas">Fichas</option>
                    <option value="Campanhas">Campanhas</option>
                </select>
                <button type="button" className="item-list" aria-current={selectedAtual === "Sistema" ? "page" : undefined}
                    onClick={() => navegar("Sistema")}>Sistema</button>
                <button type="button" className="item-list" aria-current={selectedAtual === "Comunidade" ? "page" : undefined}
                    onClick={() => navegar("Comunidade")}>Comunidade</button>
                {moderador && <button type="button" className="item-list" aria-current={selectedAtual === "Denúncias" ? "page" : undefined}
                    onClick={() => navegar("Denúncias")}>Denúncias</button>}
            </nav>
            <div className="item-list perfil">
                <button type="button" className={usuario ? "conta-atalho conta-atalho-avatar" : "conta-atalho"}
                    aria-label={usuario ? "Minha conta" : undefined}
                    aria-haspopup={usuario ? "dialog" : undefined}
                    aria-current={selectedAtual === "Conta" ? "page" : undefined}
                    onClick={() => {
                        if (!usuario) return navegar("Conta");
                        setPerfilAberto(true);
                        fecharMenu();
                    }}>
                    {usuario ? (
                        <Foto className="img-icon" arquivo={imagem} padrao={fotoPerfil} alt="" onError={() => setFotoComErro(foto)} />
                    ) : "Conta"}
                </button>
            </div>
        </div>
    );
}
