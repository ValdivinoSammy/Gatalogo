import { obterCliente } from "../../../services/auth.js";
import { resultado } from "../../../services/banco.js";

export const tipos = [4,6,8,10,12,20,100];
export const limite = 1000;

export function formula(dados, bonus) {
  const grupos = tipos.map(d => {
    const n = dados.filter(x => x === d).length;
    return n ? n + "D" + d : null;
  }).filter(Boolean);
  if (!grupos.length) return "Selecione os dados";
  return grupos.join(" + ") + (bonus ? (bonus < 0 ? " − " : " + ") + Math.abs(bonus) : "");
}

export function listarBuilds(sala, ficha) {
  const query = obterCliente().from("rolagens_salvas").select("id,nome,dados,bonus");
  return resultado((ficha ? query.eq("ficha_id",ficha) : query.eq("sala_id",sala)).order("nome"));
}

export function salvarBuild(sala, ficha, id, campos) {
  const tabela = obterCliente().from("rolagens_salvas");
  const pedido = id ? tabela.update(campos).eq("id",id) :
    tabela.insert({ ...campos, ficha_id: ficha, sala_id: ficha ? null : sala });
  return resultado(pedido.select("id,nome,dados,bonus").single());
}

export function excluirBuild(id) {
  return resultado(obterCliente().from("rolagens_salvas").delete().eq("id",id).select("id").single());
}

export function rolar(sala, personagem, dados, bonus, id = null) {
  return resultado(obterCliente().rpc("rolar_dados", {
    sala, personagem, faces: id ? null : dados, modificador: id ? null : bonus, build: id,
  }));
}
