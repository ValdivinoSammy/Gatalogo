import Icone from "../../../Icone.jsx";
import { useContext} from "react";
import { FichaContext } from "../../../../contexts/FichaContext.jsx";

import Foto from "../../../Foto.jsx";

function FotosAndInfos() {
    const {personagemImg, setpersoangemImg, personagemInfos, setpersonagemInfos} = useContext(FichaContext);

    return (
        <div className="div-picture-infos">
            <div className="picture-area">
                <Foto alt="Personagem" className="img-picture-caracter" arquivo={personagemImg} />
                <label htmlFor="picture-caracter" className="input-picture-caracter" title="Escolher foto"><Icone nome="foto" /></label>
                <input id="picture-caracter" type="file" accept="image/*" onChange={e =>{ setpersoangemImg(e.target.files[0]) }} /></div>
            <label className="sobre-personagem">
                <span className="no-m">Nome</span>
                <input className="s-p-infos" type="text" maxLength={30} name="nome" placeholder="Nome do personagem" onChange={ e => setpersonagemInfos(prev => ({...prev, nome: e.target.value})) } value={personagemInfos.nome} />
            </label>
            <label className="sobre-personagem">
                <span className="no-m">Idade</span>
                <input className="s-p-infos" type="Number" min={0} name="idade" onChange={ e => setpersonagemInfos(prev => ({...prev, idade: e.target.value})) } value={personagemInfos.idade} />
            </label>
            {personagemInfos.cr != null && <label className="sobre-personagem">
                <span className="no-m">Classe / Raça</span>
                <input className="s-p-infos" type="text" maxLength={30} name="classe" onChange={ e => setpersonagemInfos(prev => ({...prev, cr: e.target.value})) } value={personagemInfos.cr} />
            </label>}
            {personagemInfos.exp != null && <label className="sobre-personagem">
                <span className="no-m">Nível / Experiência</span>
                <input className="s-p-infos" type="text" inputMode="numeric" maxLength={30}  name="nivel" onChange={ e => setpersonagemInfos(prev => ({...prev, exp: e.target.value})) } value={personagemInfos.exp} />
            </label>}
        </div>
    )
}

export default FotosAndInfos