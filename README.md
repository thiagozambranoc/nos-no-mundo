# Nós no Mundo 🌎
*nossa rota a dois*

App de viagens do Thiago e da namorada: várias viagens, e em cada uma roteiro dia a dia, voos (com conexões e salas VIP),
hospedagem, aluguel de carro, passeios, gastos (R$/US$, orçamento), documentos (abrem sem internet) e mapa.

- Abrir/instalar no iPhone: Safari → https://thiagozambranoc.github.io/nos-no-mundo/ → Compartilhar → Adicionar à Tela de Início.
- Código em `src/`. Para publicar: `python3 src/build.py` (gera `docs/`, que é o que o GitHub Pages serve).
- Banco: Supabase (projeto nos-no-mundo). Tabelas viagens, membros, convites, itens; gaveta de arquivos `docs`.
  Só quem é membro da viagem enxerga a viagem (convite por e-mail).
