const marcas = {
  "discord.com": "Discord", "discord.gg": "Discord", "instagram.com": "Instagram",
  "x.com": "X", "twitter.com": "X", "twitch.tv": "Twitch", "tiktok.com": "TikTok",
  "youtube.com": "YouTube", "youtu.be": "YouTube", "facebook.com": "Facebook",
  "bsky.app": "Bluesky", "t.me": "Telegram",
};

function nomeRede(host) {
  const dominio = Object.keys(marcas).find(d => host === d || host.endsWith("." + d));
  return marcas[dominio] ?? host;
}

const icones = {
  Discord: <path fillRule="evenodd" d="M20.3 4.7A19 19 0 0 0 15.6 3l-.6 1.3a17 17 0 0 0-6 0L8.4 3a19 19 0 0 0-4.7 1.7C.8 9 .1 13.2.5 17.4A19 19 0 0 0 6.3 20.5l1.2-2a12 12 0 0 1-1.9-.9l.5-.4c3.8 1.8 8 1.8 11.8 0l.5.4a12 12 0 0 1-1.9.9l1.2 2a19 19 0 0 0 5.8-3.1c.4-4.2-.3-8.4-3.2-12.7ZM10 12.5a2 2.4 0 1 1-4 0 2 2.4 0 1 1 4 0Zm8 0a2 2.4 0 1 1-4 0 2 2.4 0 1 1 4 0Z" />,
  Instagram: <><g stroke="currentColor" fill="none" strokeWidth="2"><rect x="2" y="2" width="20" height="20" rx="6" /><circle cx="12" cy="12" r="4.5" /></g><circle cx="18" cy="6" r="1.3" /></>,
  X: <path fillRule="evenodd" d="M2 2h6l5.5 7.5L20 2h2l-7.6 8.8L22.5 22h-6l-6-8.3L3.4 22H1.3l8.3-9.6L2 2Zm3 1.5 12.3 17h2.2L7.2 3.5Z" />,
  Twitch: <path fillRule="evenodd" d="M4 1h19v14l-6 6h-5l-3 3H6v-3H1V6Zm2 2v14h5v3l3-3h4l3-3V3Zm5 4h2v6h-2zm5 0h2v6h-2z" />,
  TikTok: <path d="M14 2h3.4A5.6 5.6 0 0 0 23 7.5v3.6a9 9 0 0 1-5.5-1.9v7A7.2 7.2 0 1 1 10 9v3.7a3.5 3.5 0 1 0 4 3.5Z" />,
  YouTube: <path fillRule="evenodd" d="M5 4h14q4 0 4 5v6q0 5-4 5H5q-4 0-4-5V9q0-5 4-5Zm5 4v8l7-4Z" />,
  Facebook: <path d="M14 23V13h3.5l.6-4H14V6.5Q14 5 16 5h2V1h-3q-5 0-5 5v3H7v4h3v10Z" />,
  Bluesky: <path d="M12 11C10 7 4 1 1.8 2.8.6 4 .8 10 2.6 12c1 1 3 1.3 5 1-6 1-6 4-2 7.7 3.5 3 5.5-2 6.4-5 .9 3 2.9 8 6.4 5 4-3.7 4-6.7-2-7.7 2 .3 4 0 5-1 1.8-2 2-8 .8-9.2C20 1 14 7 12 11Z" />,
  Telegram: <path d="M2 11 21 3q2-.8 1.6 1.6L19 21q-.3 1.5-2 .5l-7-5 8-9-10.5 7L2 13q-2-1 0-2Z" />,
};

export function Rede({ valor }) {
  if (typeof valor !== "string" || !URL.canParse(valor)) return null;
  const url = new URL(valor);
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const nome = nomeRede(url.hostname.replace(/^www\./, ""));
  return <a href={url.href} target="_blank" rel="noopener noreferrer" title={nome} aria-label={nome}>
    <IconeRede nome={nome} />
  </a>;
}

export default function IconeRede({ nome }) {
  return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
    {icones[nome] ?? <path fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
      d="m9 15 6-6m-5-2 3-3a5 5 0 0 1 7 7l-3 3m-3 3-3 3a5 5 0 0 1-7-7l3-3" />}
  </svg>;
}
