import { novoModelo } from "../../services/modelos.js";
import { secoes } from "../../services/tabelasFicha.js";

export const identidade = {
    pessoal: ["Informações pessoais", ["idade", "Idade", "numero"]],
    origem: ["Classe e raça", ["classe", "Classe"], ["raca", "Raça"]],
    progresso: ["Progressão", ["nivel", "Nível", "numero"], ["exp", "Experiência", "numero"]],
};

const registros = [
    ["habilidades", "Habilidades", "Habilidade", "Custo", "Efeito"],
    ["notas", "Anotações", "Anotações"],
    ["magias", "Magias", "Magia", "Custo", "Efeito"],
    ["condicoes", "Condições", "Condição", "Duração", "Efeito"],
    ["resistencias", "Resistências e vulnerabilidades", "Tipo", "Modificador"],
    ["moedas", "Moedas", "Moeda", "Quantidade"],
    ["companheiros", "Companheiros", "Nome", "Descrição"],
    ["reputacao", "Reputação", "Facção", "Reputação"],
    ["talentos", "Talentos e passivas", "Talento", "Efeito"],
    ["missoes", "Missões", "Objetivo", "Descrição", "Concluída"],
];

export const modulos = {
    ...Object.fromEntries(Object.entries(identidade).map(([id, [nome]]) => [id, nome])),
    ...secoes, equipamentos: "Equipamentos", dados: "Rolagem de dados",
    ...Object.fromEntries(registros.map(([id, nome]) => [id, nome])),
};
export const iniciais = [...Object.keys(identidade), ...Object.keys(secoes), "habilidades", "notas", "dados"];

export function modeloBase() {
    const modelo = novoModelo();
    const { atributos, myMaster, status } = modelo.grupos;
    atributos[0].valores = ["Físico", "Perspicácia", "Raciocínio", "Ímpeto", "Vitalidade"]
        .map(nome => ({ id: crypto.randomUUID(), nome, valor: 0 }));
    myMaster[0].valores = [
        "Acrobatismo", "Arremessar", "Atletismo", "Atuação", "Diplomacia", "Disparos", "Força",
        "Inteligência", "Intimidação", "Intuição", "Investigação", "Luta Armado", "Luta Desarmado",
        "Percepção", "Perícia Criminal", "Precisão", "Reflexo", "Resiliência", "Resistência",
        "Tratamento Médico", "Vontade",
    ]
        .map(nome => ({ id: crypto.randomUUID(), nome, bonus: 0 }));
    status[0].regras = {
        barras: [{ id: "mana", nome: "Mana", cor: "#7062ce", inicial: 8 }],
        campos: [{ id: "def", nome: "Defesa", tipo: "numero" }, { id: "mov", nome: "Movimento (m)", tipo: "numero" }],
    };
    modelo.abas = registros.map(([id, nome, ...campos]) => ({
        id, nome, repetir: id !== "notas",
        campos: campos.map((nome, i) => ({
            id: id + i, nome,
            tipo: ["Descrição", "Efeito", "Anotações"].includes(nome) ? "longo"
                : nome === "Concluída" ? "marca" : ["Modificador", "Quantidade"].includes(nome) ? "numero" : "texto",
        })),
    }));
    return modelo;
}
