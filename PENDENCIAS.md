## Rodada de 31/12/2026

- [x] **Sino de notificações — erro 404 em `pedidos_mesa`**. Antes da próxima publicação, revisar e aplicar no Supabase as migrações pendentes de 31/12/2026, incluindo `202612310001_oficina.sql`, que cria a função. Confirmar que os pedidos da mesa aparecem para o mestre, que os convites continuam funcionando e que a consulta não retorna 404 ao voltar à janela ou após 60 segundos.
- [x] **Regras de maestrias em comum** — Permitir escolher onde aplicar o efeito com “Aplicar em todas” ou “Apenas em [nome da maestria]”. Manter essa escolha independente das condições e de quem recebe o bônus. Exemplo de teste — se Personagem e Echol forem treinados em Percepção e em outras maestrias, com “Apenas em Percepção” e ambos como destinatários, os dois recebem +3 só em Percepção. Refletir a escolha no resumo da regra, na ajuda, na prévia e na campanha. Respeitar o nome personalizado da aba.

- [x] **Bônus e efeitos dentro da ficha** — Substituir a lista solta abaixo da ficha pela consulta no próprio campo, tanto na prévia de teste quanto na campanha. Aplicar a maestrias, atributos, status, recursos e campos personalizados afetados pelo motor de regras.
  - Preservar a base. Se houver alteração, mostrar a base menor e riscada ao lado do valor atual em destaque. Usar lilás para valor original, verde para aumento e vermelho para redução. Manter os sinais e indicar o valor usado na rolagem.
  - Clicar no bônus abre um card central sobre o fundo desfocado, sem disparar a rolagem. Mostrar campo, tabela, valor atual, base, cada contribuição com sinal, total e, para maestrias, se é treinado (base positiva). Cada origem pode ser expandida para explicar o efeito. Respeitar a visibilidade definida pelo mestre, inclusive para efeitos secretos.
  - Em “Minhas maestrias”, mostrar também as de base zero com bônus ou penalidade ativa. Ao terminar o efeito, retirar da lista se a base continuar zero e não houver outros efeitos. Respeitar nomes personalizados.
  - Usar ícones SVG por origem, abertura a partir do bônus e transições breves nas mudanças de valor. Conferir celular, PC, ambos os temas, teclado, movimento reduzido e retorno do foco e da rolagem ao fechar.
  - Validar com Percepção de Personagem (+2 de base e +3 de regra = +5) e Echol (+3 de base e +3 de regra = +6), discriminando as origens de cada tabela.
  - A balança indica quando os efeitos se anulam. A aba completa mostra o valor atual ao lado da base editável quando há efeitos.

- [x] **Comparação personalizada** — Limites e critérios independentes para cada tabela, aviso de condições gerais e prévia interativa por par. A simulação não grava valores nas fichas. O sistema envia os critérios compilados ao motor já disponível nas campanhas.

### Verificação

As migrações 202612310001 e 202612310002 foram aplicadas juntas no Supabase como `oficina_e_regras_mesa`. As duas consultas do sino responderam no banco com o papel autenticado. O teste de pedidos, convites e permissões usou personagens simulados no PostgreSQL local. No Chrome, o teste de foco e atualização após 60 segundos usou respostas simuladas. A interface continua local até a próxima publicação.
