import { nomeMaestrias } from "../../services/modelos.js";
import { camposRegra } from "./motor.js";

// A ficha continua guardando só a base. Cada campo consulta o mesmo cálculo usado nos testes.
export function valoresDaFicha(modelo, instancia, { efeitos, valores, final }) {
    const campos = new Map();
    const status = instancia.grupos.status[0];
    const idsStatus = new Set(["PV", "PVMAX", ...(status.regras.barras || []).flatMap(b=>[b.id,b.id+"MAX"]),
        ...(status.regras.campos || []).map(c=>c.id)]);
    function incluir(id, nome, grupo, maestria = false) {
        campos.set(id, { nome, grupo, maestria, base:Number(valores[id] || 0),
            atual:Number(final[id] || 0), efeitos:[] });
    }
    for (const [id,nome] of Object.entries(camposRegra(modelo))) {
        incluir(id,nome,idsStatus.has(id) ? "Status · "+status.nome : "Personagem");
    }
    for (const tipo of ["atributos","myMaster"]) {
        const maestria = tipo==="myMaster";
        const aba = maestria ? nomeMaestrias(modelo) : "Atributos";
        for (const tabela of instancia.grupos[tipo]) {
            for (const campo of tabela.valores) incluir(campo.id,campo.nome,aba+" · "+tabela.nome,maestria);
        }
    }
    for (const efeito of efeitos) campos.get(efeito.alvo)?.efeitos.push(efeito);
    return campos;
}
