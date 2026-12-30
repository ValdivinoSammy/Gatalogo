import { useContext, useState } from "react";
import { FichaContext } from "../../contexts/FichaContext.jsx";
import { abrirCopia, dadosDaCopia } from "../../services/copiaFicha.js";
import EditorModelo from "../Sistema/EditorModelo.jsx";

export default function EditorCopia({ ficha, voltar, naMesa = false }) {
  const { banco } = useContext(FichaContext);
  const [rascunho] = useState(() => abrirCopia(ficha));
  const modelo = { ...ficha.modeloFicha, grupos: rascunho.grupos };

  async function salvar(instancia) {
    await banco.salvarFicha({
      ...ficha,
      ...dadosDaCopia(instancia, modelo),
      personagemImg: instancia.personagem.foto,
      atualizadaEm: Date.now(),
    }, true);
    voltar();
  }

  return <EditorModelo jogador inicial={modelo} rascunho={rascunho}
    gravarFicha={salvar} voltar={voltar} biblioteca
    destino={naMesa ? "Campanha" : "Minhas fichas"} />;
}
