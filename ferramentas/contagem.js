// Contagem diária das viagens (roda todo dia às 11h, por uma tarefa agendada).
// Para cada viagem que começa daqui a 0..90 dias, manda "faltam X dias" + uma dica que muda a cada dia
// para os aparelhos dos membros da viagem. Uso: node contagem.js [--teste]  (--teste: só mostra, não envia)
// Chaves no Supabase (tabela config, chave push_vapid); envio com curl (passa pelo proxy do ambiente).
const { execFileSync } = require('child_process');
const webpush = require('web-push');
const B = 'https://fygpyjdbigrndpeyolwi.supabase.co/rest/v1';
const TESTE = process.argv.includes('--teste');
const get = q => JSON.parse(execFileSync('curl', ['-sS', `${B}/${q}`], { encoding: 'utf8' }));

const DICAS = [
  'Comecem a arrumar as malas 🧳',
  'Já pensem nas roupas que vão levar 🧥',
  'Separem os documentos da viagem 📄',
  'Confiram se o passaporte está em dia 🛂',
  'Que tal ir comprando o dólar? 💵',
  'Salvem no app os lugares que querem conhecer 📍',
  'Confiram os voos e as reservas no app ✈️',
  'Façam a lista do que não pode faltar na mala ✅',
  'Vejam carregadores e adaptador de tomada 🔌',
  'Pesquisem os restaurantes que querem provar 🍽️',
];

const hoje = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo' }));
const hojeISO = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}-${String(hoje.getDate()).padStart(2, '0')}`;
const dias = ini => Math.round((new Date(ini + 'T12:00:00Z') - new Date(hojeISO + 'T12:00:00Z')) / 864e5);

const vapid = (get('config?chave=eq.push_vapid&select=valor')[0] || {}).valor;
const viagens = get('viagens?select=id,nome,inicio,dados').filter(v => v.inicio && !(v.dados && v.dados.cancelada) && dias(v.inicio) >= 0 && dias(v.inicio) <= 90);
const membros = get('membros?select=viagem_id,user_id');
const subs = get('push_inscricoes?desativado=eq.false&select=endpoint,user_id,inscricao');
const saida = { hoje: hojeISO, viagens: [], enviados: 0, falhas: [] };

for (const v of viagens) {
  const n = dias(v.inicio), em = (v.dados && v.dados.emoji) || '🌎';
  const titulo = n === 0 ? `${em} ${v.nome}: é hoje! ✈️` : n === 1 ? `${em} ${v.nome}: é amanhã! ✈️` : `${em} ${v.nome}: faltam ${n} dias`;
  const corpo = n === 0 ? 'Boa viagem! Tudo está no app 💛' : n === 1 ? 'Confiram a mala, os documentos e o horário do voo 🧳' : DICAS[n % DICAS.length];
  const quem = new Set(membros.filter(m => m.viagem_id === v.id).map(m => m.user_id));
  const alvo = subs.filter(s => quem.has(s.user_id));
  saida.viagens.push({ nome: v.nome, dias: n, titulo, corpo, aparelhos: alvo.length });
  if (TESTE || !vapid) continue;
  const payload = JSON.stringify({ titulo, corpo, url: './#v/' + v.id });
  for (const s of alvo) {
    try {
      const req = webpush.generateRequestDetails(s.inscricao, payload, { vapidDetails: vapid, TTL: 12 * 3600, urgency: 'normal' });
      const args = ['-sS', '-o', '/dev/null', '-w', '%{http_code}', '-X', 'POST', req.endpoint];
      for (const [k, val] of Object.entries(req.headers)) args.push('-H', `${k}: ${val}`);
      args.push('--data-binary', '@-');
      const code = execFileSync('curl', args, { input: req.body, encoding: 'utf8' }).trim();
      if (code.startsWith('2')) saida.enviados++;
      else {
        saida.falhas.push(`${code} ${s.endpoint.slice(0, 40)}`);
        if (code === '404' || code === '410') execFileSync('curl', ['-sS', '-X', 'PATCH', `${B}/push_inscricoes?endpoint=eq.${encodeURIComponent(s.endpoint)}`, '-H', 'Content-Type: application/json', '-d', '{"desativado":true}']);
      }
    } catch (e) { saida.falhas.push(String(e.message || e).slice(0, 120)); }
  }
}
if (!vapid) saida.falhas.push('sem chaves de push no banco (config/push_vapid)');
console.log(JSON.stringify(saida, null, 1));
