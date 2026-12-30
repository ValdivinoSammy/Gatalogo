import { obterCliente } from "./auth.js";
import { carregarFoto, carregarInventario, enviarFoto, removerFoto, resultado } from "./banco.js";
import { instanciarModelo } from "./modelos.js";

export function instanciaDaMesa({ personagemInfos, grupos, respostas, registros, vinculos }) {
  return { personagem: personagemInfos, grupos, respostas, registros, vinculos };
}

export async function abrirPersonagem(ficha) {
  const instancia = instanciaDaMesa(ficha.dados);
  const foto = await carregarFoto(ficha.foto);
  const inventario = await Promise.all(instancia.grupos.inventario.map(async t =>
    ({ ...t, valores: await carregarInventario(t.valores) })));
  return { ...instancia, personagem: { ...instancia.personagem, foto }, grupos: { ...instancia.grupos, inventario } };
}

// Quando o mestre revela uma tabela, preserve o rascunho das demais.
export function sincronizarTabelas(modelo, rascunho, salvo) {
  const grupos = instanciarModelo(modelo).grupos;
  for (const [tipo, lista] of Object.entries(grupos)) {
    const atuais = rascunho.grupos[tipo];
    grupos[tipo] = lista.map(t => atuais.find(a => a.id === t.id)
      ?? salvo?.grupos[tipo].find(a => a.id === t.id) ?? t)
      .concat(atuais.filter(t => t.propria));
  }
  return { ...rascunho, grupos };
}

export async function salvarPersonagem(sala, dono, anterior, instancia) {
  const enviados = [];
  async function caminho(arquivo, antigo) {
    if (!(arquivo instanceof File)) return antigo ?? null;
    const novo = await enviarFoto(dono, arquivo);
    enviados.push(novo);
    return novo;
  }
  let enviando = false;
  try {
    const { foto, ...personagem } = instancia.personagem;
    const retrato = await caminho(foto, anterior?.foto);
    const inventario = [];
    for (const t of instancia.grupos.inventario) {
      const valores = [];
      for (const { imagem, caminhoImagem, ...item } of t.valores) {
        valores.push({ ...item, caminhoImagem: await caminho(imagem, caminhoImagem) });
      }
      inventario.push({ ...t, valores });
    }
    const ficha = { ...instancia, personagem, grupos: { ...instancia.grupos, inventario } };
    enviando = true;
    return await resultado(obterCliente().rpc("salvar_personagem", {
      sala, personagem: anterior?.id ?? null, revisao: anterior?.dados.versao ?? null, ficha, retrato,
    }));
  } catch (e) {
    if (!enviando || e.code) await Promise.all(enviados.map(removerFoto));
    throw e;
  }
}
