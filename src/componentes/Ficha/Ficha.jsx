import { lazy, Suspense, useState } from 'react';
import FichasGerenciamento from './compsFicha/FichasGerenciamento.jsx';
import Carregamento from '../Carregamento.jsx';
import './ficha.css';

const EditorCopia = lazy(() => import("./EditorCopia.jsx"));
const FichaCriacao = lazy(() => import("./compsFicha/FichaCriacao.jsx"));

export default function Ficha() {
  const [fichaShow, setFichaShow] = useState("FichaGerenciamento");

  if (fichaShow === "FichaGerenciamento") return <FichasGerenciamento setFichaShow={setFichaShow} />;
  return (
    <Suspense fallback={<Carregamento icone="fichas" mensagem="Abrindo ficha…" />}>
      {fichaShow?.modeloFicha
        ? <EditorCopia ficha={fichaShow} voltar={() => setFichaShow("FichaGerenciamento")} />
        : <FichaCriacao setFichaShow={setFichaShow} modoEdicao={fichaShow === "FichaEdicao"} />}
    </Suspense>
  );
}

