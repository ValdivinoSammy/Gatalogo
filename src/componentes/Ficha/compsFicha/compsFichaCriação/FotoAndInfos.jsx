import { useContext} from "react";
import { FichaContext } from "../../../../contexts/FichaContext.jsx";

import Foto from "../../../Foto.jsx";

function FotosAndInfos() {
    const {personagemImg, setpersoangemImg, personagemInfos, setpersonagemInfos} = useContext(FichaContext);

    return (
        <div className="div-picture-infos">
            <div className="picture-area">
                <Foto alt="Personagem" className="img-picture-caracter" arquivo={personagemImg} />
                <label htmlFor="picture-caracter" className="input-picture-caracter" >⬆</label>
                <input id="picture-caracter" type="file" accept="image/*" onChange={e =>{ setpersoangemImg(e.target.files[0]) }} /></div>
            <div className="sobre-personagem">
                <p className="no-m">Nome</p>
                <input className="s-p-infos" type="text" maxLength={30} name="nome" onChange={ e => setpersonagemInfos(prev => ({...prev, nome: e.target.value})) } value={personagemInfos.nome} />
            </div>
            <div className="sobre-personagem">
                <p className="no-m">Idade</p>
                <input className="s-p-infos" type="Number" min={0} name="idade" onChange={ e => setpersonagemInfos(prev => ({...prev, idade: e.target.value})) } value={personagemInfos.idade} />
            </div>
            <div className="sobre-personagem">
                <p className="no-m">Classe / Raça</p>
                <input className="s-p-infos" type="text" maxLength={30} name="classe" onChange={ e => setpersonagemInfos(prev => ({...prev, cr: e.target.value})) } value={personagemInfos.cr} />
            </div>
            <div className="sobre-personagem">
                <p className="no-m">Nível / Experiência</p>
                <input className="s-p-infos" type="text" inputMode="numeric" maxLength={30}  name="nivel" onChange={ e => setpersonagemInfos(prev => ({...prev, exp: e.target.value})) } value={personagemInfos.exp} />
            </div>
            <div className="sobre-personagem">
                <p className="no-m">Descrição</p>
                <textarea className="s-p-infos" onChange={ e => setpersonagemInfos(prev => ({...prev, descri: e.target.value})) } value={personagemInfos.descri}></textarea>
            </div>
        </div>
    )
}

export default FotosAndInfos