# Interações do Gatálogo

Ao criar ou revisar uma tela, avalie os padrões abaixo e reutilize os componentes existentes quando fizerem sentido. Preserve a identidade roxa e lilás e confira os temas claro e escuro, as telas estreitas, o teclado e a preferência por movimento reduzido.

- A troca de tema usa a onda de cima para baixo e o interruptor elástico de Tema.jsx. Reserve a transição de página inteira para a mudança de tema.
- Para grupos de fichas navegáveis, consulte Carrossel.jsx. Mantenha a seleção central, a profundidade lateral, o gesto horizontal, as setas e o indicador de posição.
- Em exclusões permanentes, use Segurar.jsx na confirmação do diálogo. Permita cancelar ao soltar cedo ou sair do botão.
- Em abas e seletores de opções exclusivas, use useDeslize de movimento.js com aria-pressed.
- Para conteúdo remoto com estrutura previsível, use Carregamento.jsx com esqueleto e revele o conteúdo quando estiver pronto. Para imagens, use Foto.jsx. Evite atrasos artificiais.
- Em menus contextuais e notificações, abra o diálogo a partir do botão com abrirPeloBotao de movimento.js.
- Ao alterar um conceito, confira os outros lugares onde ele aparece, incluindo a ficha, a campanha, os resumos, as opções e os exemplos de ajuda. Destaque condições e consequências importantes em negrito. Para termos que precisem de explicação, reutilize Ajuda.jsx ou Termo.jsx com o destino específico em guias.js. Confira se o fechamento devolve o foco e preserva a posição e o rascunho.
- Em buscas opcionais com espaço limitado, use Busca.jsx. Mantenha o campo aberto enquanto houver foco ou texto.

Evite empilhar efeitos que disputem a atenção ou que bloqueiem a navegação. A funcionalidade deve continuar disponível sem animação.
