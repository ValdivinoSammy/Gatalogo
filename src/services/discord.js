// Autorização pontual para preencher o link social. Não altera o Supabase Auth.
const cliente = import.meta.env.VITE_DISCORD_CLIENT_ID?.trim();
export const discordAtivo = /^\d{15,22}$/.test(cliente ?? "");
const retorno = new URL(import.meta.env.BASE_URL + "discord.html", location.origin).href;

function codificar(bytes) {
  return btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function autorizar(janela, signal) {
  const state = crypto.randomUUID();
  const verifier = codificar(crypto.getRandomValues(new Uint8Array(32)));
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const params = new URLSearchParams({
    client_id: cliente, response_type: "code", scope: "identify", redirect_uri: retorno,
    state, code_challenge: codificar(new Uint8Array(hash)), code_challenge_method: "S256",
  });
  signal.throwIfAborted();
  const code = await new Promise((resolve, reject) => {
    const canal = new BroadcastChannel("gatalogo-discord-" + state);
    const limite = setTimeout(cancelar, 180000);
    const verificar = setInterval(() => { if (janela.closed) cancelar(); }, 900);
    function limpar() {
      clearInterval(verificar);
      clearTimeout(limite);
      canal.close();
      signal.removeEventListener("abort", cancelar);
    }
    function cancelar() {
      limpar();
      reject(new Error("Conexão com o Discord cancelada."));
    }
    signal.addEventListener("abort", cancelar);
    canal.onmessage = ({ data }) => {
      if (data?.state !== state || data.iss !== "https://discord.com" || !data.code) return cancelar();
      limpar();
      resolve(data.code);
    };
    janela.location.replace("https://discord.com/oauth2/authorize?" + params);
  });
  const resposta = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST", signal,
    body: new URLSearchParams({ client_id: cliente, grant_type: "authorization_code",
      code, redirect_uri: retorno, code_verifier: verifier }),
  });
  if (!resposta.ok) throw new Error("O Discord recusou a autorização. Tente novamente.");
  const token = await resposta.json();
  const usuario = await fetch("https://discord.com/api/v10/users/@me", {
    headers: { Authorization: "Bearer " + token.access_token }, signal,
  });
  if (!usuario.ok) throw new Error("Não foi possível consultar seu perfil do Discord.");
  const { id, username } = await usuario.json();
  if (!/^\d{15,22}$/.test(id)) throw new Error("Perfil do Discord inválido.");
  return { link: "https://discord.com/users/" + id, usuario: username };
}

export async function conectarDiscord(signal) {
  const janela = window.open("about:blank", "_blank", "popup,width=520,height=720");
  if (!janela) throw new Error("Permita janelas pop-up para conectar o Discord.");
  janela.opener = null;
  try {
    return await autorizar(janela, signal);
  } finally {
    janela.close();
  }
}
