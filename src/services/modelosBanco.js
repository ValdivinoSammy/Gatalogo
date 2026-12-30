import { obterCliente } from "./auth.js";

async function consultar(pedido) {
    const { data, error } = await pedido;
    if (error) throw error;
    return data;
}

export async function listarModelos(locais = []) {
    const banco = obterCliente();
    if (locais.length) {
        await consultar(banco.from("modelos_ficha").upsert(
            locais.map(modelo => ({ id: modelo.id, modelo })), { ignoreDuplicates: true }
        ));
    }
    const lista = await consultar(banco.from("modelos_ficha").select("modelo"));
    return lista.map(item => item.modelo).sort((a,b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export function salvarModelo(modelo, apagar) {
    const tabela = obterCliente().from("modelos_ficha");
    return consultar(apagar ? tabela.delete().eq("id", modelo.id) : tabela.upsert({ id: modelo.id, modelo }));
}

export function modeloDaSala(sala) {
    return consultar(obterCliente().rpc("modelo_da_sala", { sala }));
}

export function vincularModelo(sala, modelo_id) {
    return consultar(obterCliente().rpc("vincular_modelo", { sala, modelo_id }));
}

export function definirVisibilidade(sala, tipo, alvo, mostrar, pessoa = null) {
    return consultar(obterCliente().rpc("definir_visibilidade", { sala, tipo, alvo, mostrar, pessoa }));
}
