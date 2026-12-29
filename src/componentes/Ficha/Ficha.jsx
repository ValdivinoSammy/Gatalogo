import { useState } from 'react';
import FichasGerenciamento from './compsFicha/FichasGerenciamento.jsx';
import FichaCriacao from './compsFicha/FichaCriacao.jsx';
import './ficha.css';

export default function Ficha() {
  const [fichaShow, setFichaShow] = useState("FichaGerenciamento");

  return (
    <>
      {fichaShow === "FichaGerenciamento" && <FichasGerenciamento setFichaShow={setFichaShow}/>}
      {fichaShow === "FichaCriação" && <FichaCriacao setFichaShow={setFichaShow} />}
      {fichaShow === "FichaEdicao" && <FichaCriacao setFichaShow={setFichaShow} modoEdicao />}
    </>
  )
}

