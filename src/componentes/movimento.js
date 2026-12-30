import { useLayoutEffect, useRef } from "react";

const reduzir = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function abrirPeloBotao(janela, botao) {
  const origem = botao.getBoundingClientRect();
  janela.dataset.origem = "botao";
  janela.showModal();
  if (reduzir()) return;
  const previa = janela.classList.contains("mt-previa");
  const destino = janela.getBoundingClientRect();
  const x = origem.x + origem.width / 2 - destino.x - destino.width / 2;
  const y = origem.y + origem.height / 2 - destino.y - destino.height / 2;
  const escala = previa ? .72 : .35;
  janela.animate([
    { opacity: 0, transform: "translate(" + x * (1 - escala) + "px," + y * (1 - escala) + "px) scale(" + escala + ")" },
    { opacity: 1, transform: "translate(0,0) scale(1)" },
  ], { duration: previa ? 340 : 250, easing: "cubic-bezier(.2,.8,.25,1)" });
}

// Mede a seleção antes da pintura, inclusive quando as abas quebram linha.
export function useDeslize() {
  const grupo = useRef(null);
  const anterior = useRef(null);
  useLayoutEffect(() => {
    const raiz = grupo.current;
    const atual = raiz?.querySelector('button[aria-pressed="true"]');
    if (!atual) return;
    const caixa = raiz.getBoundingClientRect();
    const r = atual.getBoundingClientRect();
    const antes = anterior.current;
    const x = r.left - caixa.left, y = r.top - caixa.top;
    anterior.current = { atual, x, y, largura: r.width };
    if (!antes || antes.atual === atual || !r.width || reduzir()) return;
    if (!("pseudoElement" in KeyframeEffect.prototype)) return;
    atual.animate([
      { transform: "translate(" + (antes.x - x) + "px," + (antes.y - y) + "px) scaleX(" + antes.largura / r.width + ")" },
      { transform: "none" },
    ], { pseudoElement: "::before", duration: 230, easing: "cubic-bezier(.2,.8,.25,1)" });
  });
  return grupo;
}

export function trocarTema(aplicar) {
  if (!document.startViewTransition || reduzir()) return aplicar();
  const transicao = document.startViewTransition(aplicar);
  transicao.ready.then(() => {
    const onda = altura => {
      const pontos = ["0 -40px", "100% -40px"];
      for (let i = 120; i >= 0; i--) {
        const curva = Math.sin(i * Math.PI / 6) * 10;
        pontos.push(i / 1.2 + "% " + (altura + curva) + "px");
      }
      return "polygon(" + pontos.join(",") + ")";
    };
    document.documentElement.animate([
      { clipPath: onda(-14) }, { clipPath: onda(innerHeight + 14) },
    ], { duration: 540, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" });
  }).catch(() => {}); // O navegador pode pular a transição em uma aba inativa.
}
