import { obterCliente } from "../../services/auth.js";
import { resultado } from "../../services/banco.js";

export function servidor(acao, dados = {}) {
    return resultado(obterCliente().rpc("estudio", { acao, dados }));
}
