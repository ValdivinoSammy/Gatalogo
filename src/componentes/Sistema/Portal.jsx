import { useEffect, useRef, useState } from "react";

const linhas = ["Inicializando o sistema…","Identidade reconhecida.","Aguardando autorização…"];
export default function Portal({ aceitar, sair, ocupado, erro }) {
    const [fase, mudar] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches ? linhas.length : 0);
    const [aceito, marcar] = useState(false);
    const painel = useRef(null);

    async function fechar() {
        const elemento = painel.current;
        if (!elemento || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const animacao = elemento.animate([
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(1.015)", boxShadow: "0 0 48px #cc99ff99", offset: .23 },
            { transform: "translateX(-3px) scale(1,.98)", offset: .35 },
            { transform: "translateX(3px) scale(1,.96)", offset: .41 },
            { transform: "scale(1,.006)", opacity: 1, background: "#ead5ff", offset: .76 },
            { transform: "scale(.04,.006)", opacity: 0 },
        ], { duration: 620, easing: "ease-in-out", fill: "forwards" });
        await animacao.finished.catch(() => {});
    }

    useEffect(() => {
        if (fase >= linhas.length) return;
        const timer = setTimeout(() => mudar(fase + 1), 880);
        return () => clearTimeout(timer);
    }, [fase]);
    return <div className="st-portal">
        {fase < linhas.length ? <div className="st-terminal" aria-live="polite">
            {linhas.slice(0,fase + 1).map(l => <p key={l}>&gt; {l}</p>)}
        </div> : <article ref={painel} aria-busy={ocupado}>
            <span className="st-interferencia" aria-hidden="true" />
            <div className="st-runa" aria-hidden="true">✧</div>
            <small>GATÁLOGO / SISTEMA</small>
            <h1>Solicitação de acesso</h1>
            <p>Crie as regras do seu universo ou descubra o que outros mestres já imaginaram.</p>
            <section tabIndex={0}>
                <h2>Termos de criação e compartilhamento</h2>
                <p>Você é responsável pelos textos, imagens, nomes e demais materiais que inclui. Use criações próprias ou materiais que tenha autorização para usar e compartilhar. Respeite os créditos e as licenças de origem.</p>
                <p>Não publique dados pessoais sem autorização, conteúdo ilegal, assédio ou material que viole direitos de terceiros. Publicações denunciadas podem ser analisadas e retiradas de circulação.</p>
                <p>Ao compartilhar por código ou em público, você permite que outros jogadores copiem, adaptem e compartilhem suas versões no Gatálogo, incluindo a ficha de um sistema. Tornar a criação privada <strong>não apaga cópias já importadas</strong>.</p>
                <p>O Gatálogo oferece as ferramentas de criação. As obras dos usuários não representam aprovação ou autoria da plataforma.</p>
            </section>
            <label><input type="checkbox" disabled={ocupado} checked={aceito} onChange={e=>marcar(e.target.checked)} /> Li e aceito os termos de criação e compartilhamento.</label>
            {erro && <p role="alert">{erro}</p>}
            <div className="st-acoes"><button disabled={ocupado} className="ms-secundario" onClick={sair}>Recusar</button>
                <button disabled={!aceito || ocupado} onClick={()=>aceitar(fechar)}>{ocupado ? "Autorizando…" : "Aceitar e entrar"}</button></div>
        </article>}
    </div>;
}
