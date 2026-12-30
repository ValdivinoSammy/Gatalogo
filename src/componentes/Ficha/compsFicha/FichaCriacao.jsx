import Icone from "../../Icone.jsx";
import FotosAndInfos from "./compsFichaCriação/FotoAndInfos.jsx";
import FGeral from "./compsFichaCriação/FichaGeral.jsx";

export default function FichaCriacao({ setFichaShow, modoEdicao }) {
    return (
        <main className="editor-ficha">
            <div className="editor-topo">
                <button className="editor-voltar" onClick={() => setFichaShow("FichaGerenciamento")}>
                    <Icone nome="voltar" /> Voltar
                </button>
                <h1>{modoEdicao ? "Editar ficha" : "Nova ficha"}</h1>
            </div>
            <div className="ficha-card-create">
                <FotosAndInfos />
                <FGeral setFichaShow={setFichaShow} modoEdicao={modoEdicao} />
            </div>
        </main>
    );
}
