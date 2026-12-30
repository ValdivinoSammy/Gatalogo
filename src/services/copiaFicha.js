import { abrirTabelas, salvarTabelas } from "./tabelasFicha.js";

// A biblioteca usa inventário plano para gerenciar os arquivos de cada item.
export function dadosDaCopia(instancia, modelo) {
  const { nome, livre, campos, abas } = modelo;
  const { personagem, grupos, respostas, registros } = instancia;
  const { nome: nomePersonagem, idade, descri } = personagem;
  return {
    ...salvarTabelas(grupos),
    personagemInfos: { nome: nomePersonagem, idade, descri },
    modeloFicha: { nome, livre, campos, abas },
    respostas, registros,
  };
}

export function abrirCopia(ficha) {
  return {
    personagem: { ...ficha.personagemInfos, foto: ficha.personagemImg },
    grupos: abrirTabelas(ficha),
    respostas: ficha.respostas,
    registros: ficha.registros,
  };
}
