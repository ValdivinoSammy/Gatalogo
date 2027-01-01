const caminhos = {
    bandeira:"M5 21V4q4-3 8 0t7 0v10q-4 3-8 0t-7 0",
    copiar:"M8 8h12v13H8zM4 16H3V3h12v1",
    ver:"M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    importar:"M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5",
    equilibrio: "M12 3v17m-5 1h10M3 7l9-2 9 2M5 7l-3 7h6L5 7m14 0-3 7h6l-3-7M2 14q3 5 6 0m8 0q3 5 6 0",
    nivel: "M4 15l8-7 8 7M4 20l8-7 8 7M12 2v2",
    regra: "M12 2l9 10-9 10L3 12zM12 7v10m-4-5h8",
    dado: "M12 2 21 7v10l-9 5-9-5V7zM12 2v5L3 17h18L12 7M3 7h18M3 7l9 15 9-15",
    mais: "M5 12h14M12 5v14",
    menos: "M5 12h14",
    excluir: "M3 6h18M9 6V3h6v3M5 6l1 14q0 1 1 1h10q1 0 1-1l1-14M10 10v7m4-7v7",
    editar: "m15 5 4 4M4 16 17 3a2 2 0 0 1 3 3L7 19l-4 1Z M12 21h9",
    defesa: "M12 2 3 6v5c0 5 5 9 9 11 4-2 9-6 9-11V6Z M12 6v11",
    movimento: "m3 17 5-12 5 5-2 3 4 2 5 1q2 0 2 3H3Z M2 9h2M1 13h2",
    foto: "M3 6h4l2-3h6l2 3h4q1 0 1 1v12q0 1-1 1H3q-1 0-1-1V7q0-1 1-1ZM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z",
    sair: "M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M9 12h12m-5-5 5 5-5 5",
    voltar: "M20 12H4m7-7-7 7 7 7",
    menu: "M3 5h18M3 12h18M3 19h18",
    fechar: "m6 6 12 12M6 18 18 6",
    mestre: "M3 6l5 5 4-8 4 8 5-5-2 11H5ZM6 21h12",
    jogador: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0Z",
    ficha: "M12 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h9l5 5v4M14 3v6h5M8 10h3m-3 4h3m4 4h7m-3.5-3.5v7",
};

export default function Icone({ nome, tamanho = 18 }) {
    return (
        <svg aria-hidden="true" className="icone-acao" width={tamanho} height={tamanho}
            viewBox="0 0 24 24" strokeWidth="1.8" stroke="currentColor" fill="none"
            strokeLinecap="round" strokeLinejoin="round">
            <path d={caminhos[nome]} />
        </svg>
    );
}
