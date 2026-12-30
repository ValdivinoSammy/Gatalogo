import IconeRede from "./IconeRede.jsx";
import { useEffect, useRef, useState } from "react";
import { obterCliente } from "../../services/auth.js";
import { conectarDiscord } from "../../services/discord.js";
import { resultado } from "../../services/banco.js";

export default function DiscordPerfil({ perfil, aoSalvar, vinculo, ocupado, bloquear, semEspaco }) {
  const redes = perfil.redes ?? [];
  const [mensagem, avisar] = useState("");
  const pedido = useRef(null);
  useEffect(() => () => pedido.current?.abort(), []);

  async function alternar() {
    if (ocupado) return;
    if (!vinculo && (semEspaco || redes.length >= 4)) return avisar("Remova um link e salve o perfil antes de conectar o Discord.");
    const controle = new AbortController();
    pedido.current = controle;
    bloquear(true);
    avisar("");
    try {
      const conta = vinculo ? null : await conectarDiscord(controle.signal);
      const proximas = conta ? [...redes, conta.link] : redes.filter(link => link !== vinculo);
      const dados = await resultado(obterCliente().from("perfis").update({ redes: proximas })
        .eq("id", perfil.id).eq("redes", JSON.stringify(redes).replace(/^\[/, "{").replace(/\]$/, "}"))
        .select("redes").single());
      aoSalvar({ ...perfil, redes: dados.redes });
      avisar(conta ? "Discord de @" + conta.usuario + " adicionado ao perfil." : "Discord removido do perfil.");
    } catch (e) {
      if (!controle.signal.aborted) avisar(e instanceof Error && !(e instanceof TypeError)
        ? e.message : "Não foi possível atualizar o Discord. Reabra o perfil e tente novamente.");
    } finally {
      bloquear(false);
    }
  }

  return <div className="perfil-discord">
    <div className="discord-linha">
      <IconeRede nome="Discord" />
      <strong>Discord</strong>
      <button type="button" disabled={ocupado} className="conta-alternar" onClick={alternar}
        aria-label={vinculo ? "Remover Discord do perfil" : "Conectar Discord"}>
        {ocupado ? "Aguarde…" : vinculo ? "Remover" : "Conectar"}
      </button>
    </div>
    <small role="status">{mensagem || (vinculo
      ? "A remoção é salva na hora."
      : "Ao conectar, o link aparece no perfil automaticamente.")}</small>
  </div>;
}
