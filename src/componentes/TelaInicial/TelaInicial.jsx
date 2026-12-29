import CardConteudo from "./CardConteudo";
import CardFooter from "./CardFooter";
import "./telaInicial.css";

function TelaInicial() {
    return (
        <div className='box'>
            <div className="welcome-banner">
                <div className="welcome-message">
                    <div className="p-lr">
                        <h2 className="no-m">Bem-vindo ao</h2>
                        <h1 className="no-m">Gatálogo</h1>
                    </div>
                    <div className="rolagem bl ">
                        <p className="no-m p-lr fw">Um espaço amigavel para organizar e jogar seus RPG.</p>
                        <p className="no-m p-lr fw">Jogue com seus amigos, desenvolva personagens, sistemas e campanhas do seu jeito, tudo em um só lugar</p>
                    </div>
                </div>
            </div>
            <div className="m-limite">
                <main className="main-conteudos">
                    <CardConteudo conteudo="Fichas" h3="Monte suas" h2="Fichas" btn="Ver Fichas" descrição="Crie e gerencie fichas de personagem de forma prática, organizada e personalizada." />
                    <CardConteudo conteudo="Campanhas" h3="Crie" h2="Campanhas" btn="Ver Campanhas" descrição="Planeje e organize suas mesas de RPG, com ferramentas para narrativa, cenas e jogadores." />
                    <CardConteudo conteudo="Sistema" h3="Desenvolva seu" h2="Sistema" btn="Ver Sistemas" descrição="Crie suas próprias regras, atributos, habilidades e mecânicas para o seu mundo." />
                </main>

                <div className="apoiadores-banner">
                    <div className="sobre-apoiadores">
                        <h2 className="txt-white no-m">Apoiadores</h2>
                        <p className="txt-white no-m">Apoie o desenvolvimento do Gatálogo e tenha acesso a conteúdos exclusivos, prévias de recursos e benefícios especiais.</p>
                        <button className="ca-btn ">Conhecer Apoios →</button>
                    </div>
                </div>

                <footer>
                    <div className="footer-center">
                        <CardFooter icon={import.meta.env.BASE_URL + "footer/PP.png"} msg="Faça uma doação" contato="PayPal" />
                        <CardFooter icon={import.meta.env.BASE_URL + "footer/discord-icon.png"} msg="Participe da comunidade" contato="Discord" />
                        <CardFooter icon={import.meta.env.BASE_URL + "footer/email.png"} msg="Fale conosco" contato="Gmail" />
                    </div>
                </footer>
            </div>

        </div>
    )
}

export default TelaInicial