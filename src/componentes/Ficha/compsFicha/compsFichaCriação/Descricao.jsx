export default function Descricao({ texto, alterar }) {
    return (
        <section className="descricao-personagem">
            <div className="base-titulo"><h2>Descrição</h2></div>
            <textarea aria-label="Descrição do personagem" value={texto ?? ""}
                readOnly={!alterar} onChange={e => alterar?.(e.target.value)}
                placeholder={alterar ? "Conte a história do personagem, sua aparência e suas motivações…" :
                    "O jogador escreverá a descrição do personagem aqui."} />
        </section>
    );
}
