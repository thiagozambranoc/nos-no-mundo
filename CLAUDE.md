# Nós no Mundo — app de viagens do Thiago (projeto pessoal, separado do TZ OFFICE)

O Thiago não é programador: responda em português simples, sem jargão.
- Código em `src/` (HTML/CSS/JS puro, sem framework). `python3 src/build.py` gera `docs/` (GitHub Pages: main /docs).
- Banco Supabase `fygpyjdbigrndpeyolwi` (chave secreta no ambiente; o proxy injeta). Nunca misturar com o banco do TZ OFFICE.
- Esquema em `supabase/schema.sql`. Segurança: RLS por viagem (`e_membro`). Documentos na gaveta `docs/<viagem_id>/...`.
- Mapa grátis (Leaflet + OpenStreetMap) com links para o Google Maps. Sem chave do Google.
- Ideias de agentes (futuro): sugestões de roteiro e restaurantes perto do hotel, alerta de conexão curta, check-in do voo, controle do orçamento.
