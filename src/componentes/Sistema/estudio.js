import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";

export function servidor(acao, dados = {}) {
    return resultado(obterCliente().rpc("estudio", { acao, dados }));
}

export async function catalogo(campanha=false) {
    try {
        return await resultado(obterCliente().rpc("catalogo_estudio", { campanha }));
    } catch (erro) {
        if (erro.code !== "PGRST202") throw erro;
        const itens = await servidor("listar");
        return campanha ? itens?.filter(i=>i.meu && i.tipo==="sistema") : itens;
    }
}
