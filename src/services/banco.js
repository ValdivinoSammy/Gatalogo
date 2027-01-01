import { dadosDaCopia } from "./copiaFicha.js";
import * as local from "./fichasDB.js";
import { obterCliente } from "./auth.js";

export async function resultado(pedido) {
  const { data, error } = await pedido;
  if (error) throw error;
  return data;
}

export function mensagemBanco(erro) {
  if (["PGRST205", "PGRST202", "42P01"].includes(erro.code)) {
    return "A configuração do banco no Supabase ainda está pendente.";
  }
  if (erro.code === "PGRST116") return "O registro mudou ou foi removido. Reabra a lista para atualizar.";
  return erro.message || "Não foi possível acessar o banco. Tente novamente.";
}

function fotos() {
  return obterCliente().storage.from("gatalogo-fotos");
}

export async function carregarFoto(caminho) {
  if (!caminho) return undefined;
  try {
    return await resultado(fotos().download(caminho));
  } catch (erro) {
    console.error("Foto indisponível", erro);
    return undefined;
  }
}

export async function enviarFoto(usuarioId, imagem) {
  if (!imagem) return null;
  const caminho = usuarioId + "/" + crypto.randomUUID();
  await resultado(fotos().upload(caminho, imagem, { contentType: imagem.type }));
  return caminho;
}

export async function removerFoto(caminho) {
  if (!caminho) return;
  try {
    await resultado(fotos().remove([caminho]));
  } catch (erro) {
    console.error("Falha ao limpar foto antiga", erro);
  }
}

export async function carregarPerfil(id) {
  const perfil = await resultado(obterCliente().from("perfis").select("*").eq("id", id).maybeSingle());
  return { id, ...perfil, imagem: await carregarFoto(perfil?.foto) };
}

export async function salvarPerfil(perfil, campos, imagem) {
  const redes = [...new Set(campos.getAll("rede").map(link => link.trim()).filter(Boolean))];
  for (const link of redes) {
    const url = URL.canParse(link) && new URL(link);
    if (!url || url.protocol !== "https:" || url.username || url.password) {
      throw new Error("Use links HTTPS sem usuário ou senha nas redes sociais.");
    }
  }
  const foto = imagem ? await enviarFoto(perfil.id, imagem) : perfil.foto;
  const linha = {
    id: perfil.id, nome: campos.get("nome").trim(), foto, redes,
    usuario: campos.get("usuario").replace(/^@/, "").toLowerCase(),
    sobre: campos.get("sobre").trim(), mostrar_campanhas: campos.has("mostrar"),
  };
  try {
    await resultado(obterCliente().from("perfis").upsert(linha).select("id").single());
  } catch (erro) {
    if (imagem && erro.code) await removerFoto(foto);
    if (erro.code === "23505") throw new Error("Esse @ já está em uso. Escolha outro.", { cause: erro });
    throw erro;
  }
  if (imagem) await removerFoto(perfil.foto);
  return { ...linha, imagem: imagem || perfil.imagem };
}

export async function carregarInventario(itens = []) {
  return Promise.all(itens.map(async item => ({
    ...item,
    imagem: await carregarFoto(item.caminhoImagem),
  })));
}

export function bancoDeFichas(dono) {
  if (!dono) return local;
  const banco = obterCliente();
  const tabela = nome => banco.from(nome);

  async function listarFichas() {
    const linhas = await resultado(tabela("fichas").select("*").eq("dono", dono));
    // Os cartões usam só o retrato. Os caminhos dos itens continuam disponíveis ao favoritar e arquivar.
    return Promise.all(linhas.map(async linha => ({
      ...linha.dados,
      id: linha.id,
      atualizadaEm: linha.atualizada_em,
      arquivar: linha.arquivada,
      favoritar: linha.favorita,
      versao: linha.versao,
      caminhoFoto: linha.foto,
      personagemImg: await carregarFoto(linha.foto),
      inventario: linha.dados.inventario ?? [],
    })));
  }

  async function salvarFicha(ficha, atualizar = false) {
    const { id, personagemImg, caminhoFoto, versao, favoritar, arquivar, atualizadaEm, ...dados } = ficha;
    const anterior = atualizar ? await resultado(tabela("fichas").select("dados,foto")
      .eq("id", id).eq("dono", dono).eq("versao", versao).single()) : null;
    const novaFoto = personagemImg instanceof File || (!caminhoFoto && personagemImg instanceof Blob);
    const foto = novaFoto ? await enviarFoto(dono, personagemImg) : anterior?.foto ?? null;
    const inventario = [];
    for (const item of dados.inventario ?? []) {
      const { imagem, caminhoImagem, ...valores } = item;
      const substituir = imagem instanceof File || (imagem instanceof Blob && !caminhoImagem);
      const caminho = substituir ? await enviarFoto(dono, imagem) : caminhoImagem;
      inventario.push({ ...valores, caminhoImagem: caminho });
    }
    const linha = {
      dados: { ...dados, inventario }, foto, favorita: Boolean(favoritar), arquivada: Boolean(arquivar),
      atualizada_em: atualizadaEm ?? Date.now(), versao: crypto.randomUUID(),
    };
    const pedido = atualizar
      ? tabela("fichas").update(linha).eq("id", id).eq("dono", dono).eq("versao", versao)
      : tabela("fichas").insert({ ...linha, id, dono });
    await resultado(pedido.select("id").single());
    if (novaFoto) await removerFoto(anterior?.foto);
    const caminhosAtuais = new Set(inventario.map(item => item.caminhoImagem));
    for (const item of anterior?.dados.inventario ?? []) {
      if (!caminhosAtuais.has(item.caminhoImagem)) await removerFoto(item.caminhoImagem);
    }
    return { ...ficha, versao: linha.versao, caminhoFoto: foto };
  }

  async function copiarDaCampanha(sala, fichaId, modelo) {
    // Reconsultar com a sessão atual evita copiar tabelas recém-ocultadas.
    const mesa = await resultado(banco.rpc("fichas_da_sala", { sala }));
    const origem = mesa.find(f => f.id === fichaId && f.minha && f.dados.grupos);
    if (!origem) throw new Error("Esta ficha não está mais disponível na campanha.");
    const dados = dadosDaCopia({ ...origem.dados, personagem: origem.dados.personagemInfos }, modelo);
    const arquivos = [];
    async function copiarArquivo(caminho) {
      if (!caminho) return null;
      const destino = dono + "/" + crypto.randomUUID();
      await resultado(fotos().copy(caminho, destino));
      arquivos.push(destino);
      return destino;
    }

    let inserindo = false;
    try {
      const foto = await copiarArquivo(origem.foto);
      const itens = [];
      for (const item of dados.inventario) {
        itens.push({ ...item, caminhoImagem: await copiarArquivo(item.caminhoImagem) });
      }
      dados.inventario = itens;
      inserindo = true;
      await resultado(tabela("fichas").insert({
        id: crypto.randomUUID(), dono, dados, foto, atualizada_em: Date.now(),
      }));
    } catch (erro) {
      // Em caso de perda de conexão após o envio, a gravação pode ter sido concluída.
      if (!inserindo || erro.code) await Promise.all(arquivos.map(removerFoto));
      throw erro;
    }
  }

  async function excluirFicha(id) {
    const excluida = await resultado(tabela("fichas").delete().eq("dono", dono).eq("id", id).select("foto,dados").single());
    await removerFoto(excluida.foto);
    for (const item of excluida.dados.inventario ?? []) await removerFoto(item.caminhoImagem);
  }

  async function listarColecoes() {
    const linhas = await resultado(tabela("colecoes").select("id,nome,colecao_fichas(ficha_id)").eq("dono", dono));
    return linhas.map(({ id, nome, colecao_fichas }) => ({
      id, nome, fichaIds: colecao_fichas.map(item => item.ficha_id),
    }));
  }

  async function salvarColecao({ id, nome }) {
    await resultado(tabela("colecoes").insert({ id, nome, dono }));
  }

  async function alterarVinculo(colecaoId, fichaId, marcado) {
    const vinculo = { dono, colecao_id: colecaoId, ficha_id: fichaId };
    const vinculos = tabela("colecao_fichas");
    await resultado(marcado ? vinculos.upsert(vinculo) : vinculos.delete().match(vinculo));
  }

  async function excluirColecao(id) {
    await resultado(tabela("colecoes").delete().eq("id", id).eq("dono", dono).select("id").single());
  }

  // O ID da ficha é único mesmo entre contas que usam o mesmo navegador.
  const recibo = id => "gatalogo:importada:" + id;

  async function fichasPendentes() {
    const locais = (await local.listarFichas()).filter(ficha => !localStorage.getItem(recibo(ficha.id)));
    const pendentes = [];
    for (let i = 0; i < locais.length; i += 50) {
      const lote = locais.slice(i, i + 50);
      const existentes = await resultado(tabela("fichas").select("id")
        .eq("dono", dono).in("id", lote.map(ficha => ficha.id)));
      const ids = new Set(existentes.map(linha => linha.id));
      for (const ficha of lote) {
        if (ids.has(ficha.id)) localStorage.setItem(recibo(ficha.id), "1");
        else pendentes.push(ficha);
      }
    }
    return pendentes;
  }

  async function importar(ids) {
    const pendentes = (await fichasPendentes()).filter(ficha => ids.includes(ficha.id));
    const colecoes = await local.listarColecoes();
    let total = 0;
    for (const ficha of pendentes) {
      await salvarFicha(ficha);
      localStorage.setItem(recibo(ficha.id), "1");
      total++;
      for (const { id, nome, fichaIds } of colecoes) {
        if (!fichaIds.includes(ficha.id)) continue;
        await resultado(tabela("colecoes").upsert({ id, nome, dono }, { ignoreDuplicates: true }));
        await alterarVinculo(id, ficha.id, true);
      }
    }
    return total;
  }

  return { copiarDaCampanha, fichasPendentes, importar, listarFichas, salvarFicha, excluirFicha, listarColecoes, salvarColecao, excluirColecao, alterarVinculo };
}
