/* Nós no Mundo · nossa rota a dois */
const SUPA = 'https://fygpyjdbigrndpeyolwi.supabase.co';
const KEY = 'sb_publishable_GIfH6IYTcSHqTAbyt-W6yQ_k4uH1odW';
const sb = supabase.createClient(SUPA, KEY, { auth: { persistSession: true, autoRefreshToken: true } });

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tela = $('tela');
let eu = null, viagens = [], V = null, itens = [], aba = 'resumo', canal = null, mapa = null;

/* ---------- datas e fusos ---------- */
const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const dataBR = d => { if (!d) return ''; const [a, m, dd] = d.slice(0, 10).split('-'); return `${dd}/${m}`; };
const diaLongo = d => { const x = new Date(d + 'T12:00:00'); return `${DIAS[x.getDay()]}, ${x.getDate()} de ${MESES[x.getMonth()]}`; };
const horaDe = dt => (dt || '').slice(11, 16);
function offsetMin(ts, tz) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(ts).map(x => [x.type, x.value]));
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - ts) / 60000;
}
function paraUTC(local, tz) { // "2027-02-10T22:35" no fuso tz -> ms
  if (!local) return null;
  const [d, h] = local.split('T'), [a, m, dd] = d.split('-').map(Number), [hh, mi] = (h || '00:00').split(':').map(Number);
  const chute = Date.UTC(a, m - 1, dd, hh, mi);
  if (!tz) return chute;
  let ts = chute - offsetMin(chute, tz) * 60000;
  return chute - offsetMin(ts, tz) * 60000;
}
const fuso = iata => (AEROPORTOS[(iata || '').toUpperCase()] || [])[2];
const duracao = min => { if (min == null || isNaN(min)) return ''; const h = Math.floor(min / 60), m = Math.round(min % 60); return h ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`; };
function diasEntre(a, b) { const r = []; if (!a || !b) return r; let d = new Date(a + 'T12:00:00'); const f = new Date(b + 'T12:00:00'); while (d <= f && r.length < 120) { r.push(d.toISOString().slice(0, 10)); d.setDate(d.getDate() + 1); } return r; }
const hojeISO = () => new Date().toLocaleDateString('sv-SE');

/* ---------- dinheiro ---------- */
const emo = () => (V && V.dados && V.dados.emoji) || '🌎';
const cot = () => Number((V && V.dados && V.dados.cotacao) || 5.5);
const milheiro = () => Number((V && V.dados && V.dados.milheiro) || 17);
const custoMilhas = d => d && d.milhas ? Number(d.milhas) / 1000 * milheiro() + (Number(d.taxa) || 0) : null;
const emReal = (v, moeda) => (Number(v) || 0) * ((moeda || 'BRL') === 'USD' ? cot() : (moeda === 'EUR' ? cot() * 1.08 : 1));
const fmt = (v, moeda = 'BRL') => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: moeda, maximumFractionDigits: 0 });
const valorDe = it => custoMilhas(it.dados) != null ? fmt(valorItem(it)) : it.dados.valor ? fmt(it.dados.valor, it.dados.moeda || 'BRL') : '';
const valorItem = it => { const m = custoMilhas(it.dados); return m != null ? m + emReal(it.dados.valor, it.dados.moeda) : emReal(it.dados.valor, it.dados.moeda); };

/* ---------- foto de fundo ---------- */
const FOTO_PADRAO = { url: 'https://images.unsplash.com/photo-1565444007614-6b38c78224df?w=1200&q=70&fm=jpg&fit=crop', autor: 'Kornél Máhl', link: 'https://unsplash.com/photos/rLASmVucW4c' };
const assinadas = JSON.parse(localStorage.getItem('fotosAssinadas') || '{}');
async function urlFoto(f) {
  if (!f) return FOTO_PADRAO.url;
  if (f.url) return f.url;
  if (f.caminho) {
    const c = assinadas[f.caminho]; if (c && c.ate > Date.now() + 864e5) return c.url;
    const { data } = await sb.storage.from('docs').createSignedUrl(f.caminho, 7 * 864e5 / 1000);
    if (data) { assinadas[f.caminho] = { url: data.signedUrl, ate: Date.now() + 7 * 864e5 }; localStorage.setItem('fotosAssinadas', JSON.stringify(assinadas)); return data.signedUrl; }
  }
  return FOTO_PADRAO.url;
}
const fotoCasal = () => (viagens.find(v => v.dados.foto_casal) || { dados: {} }).dados.foto_casal || null;
async function fundo(f) { const u = await urlFoto(f || fotoCasal()); document.documentElement.style.setProperty('--foto', `url("${u}")`); }
fundo(null);

/* ---------- login ---------- */
async function entrar(ev) {
  ev.preventDefault();
  const email = $('lgEmail').value.trim(), senha = $('lgSenha').value, criar = ev.submitter && ev.submitter.id === 'lgCriar', m = $('lgMsg');
  m.textContent = criar ? 'Criando conta…' : 'Entrando…';
  const r = criar ? await sb.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.href.split('#')[0] } }) : await sb.auth.signInWithPassword({ email, password: senha });
  if (r.error) { m.textContent = /Invalid login/i.test(r.error.message) ? 'E-mail ou senha errados.' : /not confirmed/i.test(r.error.message) ? 'Confirme o teu e-mail (olha a caixa de entrada) e depois toque em Entrar.' : r.error.message; return; }
  if (criar && !r.data.session) m.textContent = 'Conta criada! Confirme pelo e-mail que chegou e depois toque em Entrar.';
}
$('lgForm').addEventListener('submit', entrar);


/* ---------- Face ID (trava ao abrir o app) ---------- */
const BIO_MIN = 5; // minutos fora do app até pedir o Face ID de novo
const b64e = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const bioGuardado = () => { try { return JSON.parse(localStorage.getItem('nnmBio') || 'null'); } catch (_) { return null; } };
const bioLigado = () => { const b = bioGuardado(); return !!(b && (!eu || b.u === eu.id)); };
let travado = false, saiuEm = 0;
async function bioDisponivel() { try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch (_) { return false; } }
function travar() { travado = true; $('trava').hidden = false; $('trvMsg').textContent = ''; }
function destravar() { travado = false; $('trava').hidden = true; }
let pedindo = false;
async function pedirFaceID() {
  const b = bioGuardado(); if (!b) return destravar();
  if (pedindo) return; pedindo = true;
  $('trvMsg').textContent = '';
  try {
    await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: b64u(b.id) }], userVerification: 'required', timeout: 60000 } });
    destravar();
  } catch (e) { $('trvMsg').textContent = 'Não reconheceu. Toque no botão para tentar de novo.'; }
  finally { pedindo = false; }
}
async function ligarFaceID() {
  if (!(await bioDisponivel())) { alert('Este aparelho não tem Face ID disponível para o app. No iPhone, abra o Nós no Mundo pelo ícone da Tela de Início.'); return; }
  try {
    const c = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: 'Nós no Mundo' },
      user: { id: new TextEncoder().encode(eu.id), name: eu.email, displayName: eu.email },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'preferred' },
      timeout: 60000,
    } });
    localStorage.setItem('nnmBio', JSON.stringify({ u: eu.id, id: b64e(c.rawId) }));
    alert('✅ Face ID ligado! A partir de agora o app pede o seu rosto ao abrir.');
    if (!V) desenharInicio();
  } catch (e) { if (e && e.name !== 'NotAllowedError') alert('Não deu para ligar o Face ID: ' + (e.message || e)); }
}
function desligarFaceID() { if (confirm('Desligar o Face ID neste celular? O app vai abrir direto, sem pedir o rosto.')) { localStorage.removeItem('nnmBio'); if (!V) desenharInicio(); } }
function botaoBioHTML() { return window.PublicKeyCredential ? (bioLigado() ? `<button class="fantasma mini" id="bioBtn">🔒 Face ID ligado</button>` : `<button class="fantasma mini" id="bioBtn">🔒 Ativar Face ID</button>`) : ''; }
$('trvBotao').onclick = pedirFaceID;
$('trvSenha').onclick = async () => { localStorage.removeItem('nnmBio'); destravar(); await sb.auth.signOut(); };
if (bioGuardado()) travar(); // cobre a tela antes de qualquer coisa aparecer
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { saiuEm = Date.now(); return; }
  if (eu && bioLigado() && !travado && saiuEm && Date.now() - saiuEm > BIO_MIN * 60000) travar();
});

let iniciando = null;
function iniciar() { return iniciando || (iniciando = iniciar2().finally(() => { iniciando = null; })); }
async function iniciar2() {
  const { data } = await sb.auth.getSession();
  if (!data.session) { destravar(); $('login').hidden = false; $('topo').hidden = true; return; }
  eu = data.session.user; $('login').hidden = true; $('topo').hidden = false;
  if (bioLigado()) travar(); else destravar();
  await sb.rpc('aceitar_convites');
  await carregarViagens();
  rota();
}
sb.auth.onAuthStateChange((e, s) => { if (e === 'SIGNED_IN' && !eu) iniciar(); if (e === 'SIGNED_OUT') location.reload(); });

/* ---------- rotas ---------- */
addEventListener('hashchange', rota);
async function rota() {
  if (!eu) return;
  const [, vid, ab] = (location.hash.match(/^#v\/([0-9a-f-]+)\/?(\w+)?/) || []);
  if (vid) {
    if (!V || V.id !== vid) { V = viagens.find(v => v.id === vid); if (!V || (V.dados || {}).cancelada) { V = null; location.hash = ''; return; } await carregarItens(); }
    aba = ab || 'resumo'; desenharViagem();
  } else { V = null; if (canal) { sb.removeChannel(canal); canal = null; } desenharInicio(); }
  scrollTo(0, 0);
}
$('voltar').onclick = () => { location.hash = ''; };

/* ---------- dados ---------- */
async function carregarViagens() {
  const { data, error } = await sb.from('viagens').select('*').order('inicio', { ascending: true });
  if (error) { tela.innerHTML = `<p class="cartao">Erro ao carregar: ${esc(error.message)}</p>`; return; }
  viagens = data || [];
}
async function carregarItens() {
  const { data } = await sb.from('itens').select('*').eq('viagem_id', V.id);
  itens = data || []; setTimeout(localizarLugares, 1500);
  if (canal) sb.removeChannel(canal);
  let t = null;
  canal = sb.channel('itens-' + V.id).on('postgres_changes', { event: '*', schema: 'public', table: 'itens', filter: 'viagem_id=eq.' + V.id }, () => {
    clearTimeout(t); t = setTimeout(async () => { const { data } = await sb.from('itens').select('*').eq('viagem_id', V.id); itens = data || []; if (V) desenharViagem(true); }, 300);
  }).subscribe();
}
document.addEventListener('visibilitychange', async () => { if (!document.hidden && V) { const { data } = await sb.from('itens').select('*').eq('viagem_id', V.id); if (data) { itens = data; desenharViagem(true); } } });
const doTipo = t => itens.filter(i => i.tipo === t);
async function salvarItem(tipo, dados, id) {
  if (dados.endereco && (!id || (itens.find(i => i.id === id) || {}).dados?.endereco !== dados.endereco)) Object.assign(dados, await geocodificar(dados.endereco));
  const q = id ? sb.from('itens').update({ dados }).eq('id', id) : sb.from('itens').insert({ viagem_id: V.id, tipo, dados });
  const { error } = await q; if (error) { alert('Não salvou: ' + error.message); return; }
  await carregarItensSilencioso();
}
async function apagarItem(id) {
  const it = itens.find(i => i.id === id);
  if (it && it.tipo === 'documento' && it.dados.caminho) await sb.storage.from('docs').remove([it.dados.caminho]);
  await sb.from('itens').delete().eq('id', id); await carregarItensSilencioso();
}
async function carregarItensSilencioso() { const { data } = await sb.from('itens').select('*').eq('viagem_id', V.id); itens = data || []; desenharViagem(true); }
async function geocodificar(endereco) {
  try {
    const r = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=pt-BR&q=' + encodeURIComponent(endereco));
    const j = await r.json(); if (j[0]) return { lat: +j[0].lat, lon: +j[0].lon };
  } catch (_) {}
  return {};
}

/* ---------- tela inicial: viagens ---------- */
/* ---- Notificações (contagem diária para as viagens) ---- */
const VAPID_PUB = 'BAOXO5C5J0Lwuzbdgvo19pMwbmnMwW07XujDA6Hxt-gNhMX2FHZE30p_5GI5btvBmgH9WeJ7_CD9yBZ8gqdMK_0';
const b64u = t => { const p = '='.repeat((4 - t.length % 4) % 4), r = atob((t + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, c => c.charCodeAt(0)); };
function pushPronto() { return 'Notification' in window && Notification.permission === 'granted' && localStorage.getItem('nnmPush'); }
function botaoPushHTML() { return pushPronto() ? '' : `<button class="fantasma mini" id="ativarPush">🔔 Ativar notificações</button>`; }
async function ativarPush() {
  const msg = { set textContent(t) { const b = $('ativarPush'); if (b) b.textContent = t; } };
  if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) { alert('Para ativar no iPhone: abra o app pelo ícone da Tela de Início (Compartilhar → Adicionar à Tela de Início).'); return; }
  try {
    msg.textContent = 'Ativando…';
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') { msg.textContent = '🔔 Ativar notificações'; alert('As notificações estão bloqueadas. Libere em Ajustes → Notificações → Nós no Mundo.'); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(VAPID_PUB) });
    const j = sub.toJSON();
    const { error } = await sb.from('push_inscricoes').upsert({ endpoint: j.endpoint, inscricao: j, aparelho: navigator.userAgent.slice(0, 120), desativado: false });
    if (error) throw error;
    localStorage.setItem('nnmPush', '1'); msg.textContent = '✅ Notificações ativadas'; alert('✅ Notificações ativadas! A contagem chega todo dia às 11h.');
  } catch (e) { msg.textContent = '🔔 Ativar notificações'; alert('Não deu para ativar: ' + (e.message || e)); }
}
function desenharInicio() {
  document.body.classList.add('inicio'); $('voltar').hidden = true; $('marca').hidden = true; $('abas').hidden = true;
  $('tTitulo').textContent = 'Nós no Mundo'; $('tSub').textContent = 'nossa rota a dois';
  const h = hojeISO();
  const proxima = viagens.find(v => (v.fim || '9') >= h && !(v.dados || {}).cancelada) || viagens[0]; fundo(proxima ? proxima.dados.foto : null);
  tela.innerHTML = `<div class="cab"><h2>Nossas viagens</h2><button id="novaV">+ Nova viagem</button></div>
  <div class="viagens">${viagens.length ? viagens.map(v => {
    const falta = v.inicio ? Math.ceil((new Date(v.inicio + 'T00:00:00') - new Date(h + 'T00:00:00')) / 864e5) : null;
    const txt = falta == null ? '' : falta > 1 ? `faltam ${falta} dias` : falta === 1 ? 'é amanhã! ✈️' : falta === 0 ? 'é hoje! ✈️' : (v.fim && v.fim >= h ? 'acontecendo agora 🌟' : 'já fomos 💛');
    if ((v.dados || {}).cancelada) return `<article class="cartao vcard cancelada" data-foto="${esc(JSON.stringify(v.dados.capa || v.dados.foto || null))}" aria-label="${esc(v.nome)}: viagem cancelada"><span class="emoji" aria-hidden="true">${esc(v.dados.emoji || '🌎')}</span><span class="selo-cancelada">CANCELADA</span><h3>${esc(v.nome)}</h3><span class="mut">${esc(v.destino || '')}${v.inicio ? ' · ' + dataBR(v.inicio) + ' a ' + dataBR(v.fim) : ''}</span></article>`;
    return `<article class="cartao vcard" data-v="${v.id}" data-foto="${esc(JSON.stringify(v.dados.capa || v.dados.foto || null))}" tabindex="0" role="link" aria-label="Abrir ${esc(v.nome)}"><span class="emoji" aria-hidden="true">${esc(v.dados.emoji || '🌎')}</span>
      <span class="falta">${txt}</span><h3>${esc(v.nome)}</h3><span class="mut">${esc(v.destino || '')}${v.inicio ? ' · ' + dataBR(v.inicio) + ' a ' + dataBR(v.fim) : ''}</span></article>`;
  }).join('') : `<div class="cartao vazio">Nenhuma viagem ainda.<br>Toque em <b>+ Nova viagem</b> para começar a primeira. 🌎</div>`}</div>
  <p class="rodape-ini">${botaoPushHTML()}${botaoBioHTML()}<button class="fantasma mini" id="sair">Sair</button></p>
  ${(() => { const f = (proxima && proxima.dados.foto) || fotoCasal(); const c = f ? (f.autor ? f : null) : FOTO_PADRAO; return c ? `<p class="credito">Foto de fundo: <a target="_blank" rel="noopener" href="${esc(c.link)}">${esc(c.autor)}</a> / Unsplash</p>` : ''; })()}`;
  $('novaV').onclick = () => formViagem();
  $('sair').onclick = async () => { localStorage.removeItem('nnmBio'); await sb.auth.signOut(); };
  if ($('bioBtn')) $('bioBtn').onclick = () => bioLigado() ? desligarFaceID() : ligarFaceID();
  if ($('ativarPush')) $('ativarPush').onclick = ativarPush;
  tela.querySelectorAll('[data-foto]').forEach(async c => { const f = JSON.parse(c.dataset.foto); if (f) c.style.setProperty('--capa', `url("${await urlFoto(f)}")`); });
  tela.querySelectorAll('[data-v]').forEach(c => { const ir = () => location.hash = '#v/' + c.dataset.v; c.onclick = ir; c.onkeydown = e => { if (e.key === 'Enter') ir(); }; });
}
function formViagem(v) {
  const d = v ? v.dados : {};
  abrirModal(`<h2>${v ? 'Editar viagem' : 'Nova viagem'}</h2>
    <label for="fNome">Nome da viagem</label><input id="fNome" required value="${esc(v?.nome || '')}" placeholder="Ex.: Nova York 2027">
    <label for="fDest">Destino</label><input id="fDest" value="${esc(v?.destino || '')}" placeholder="Ex.: Nova York, EUA">
    <div class="duas"><div><label for="fIni">Ida</label><input id="fIni" type="date" required value="${esc(v?.inicio || '')}"></div><div><label for="fFim">Volta</label><input id="fFim" type="date" required value="${esc(v?.fim || '')}"></div></div>
    <div class="duas"><div><label for="fOrc">Orçamento total (R$)</label><input id="fOrc" type="number" inputmode="decimal" value="${esc(d.orcamento || '')}"></div><div><label for="fCot">Dólar hoje (R$)</label><input id="fCot" type="number" step="0.01" inputmode="decimal" value="${esc(d.cotacao || '5.50')}"></div></div>
    <label for="fMeta">Meta de dólar para levar (US$, o casal)</label><input id="fMeta" type="number" inputmode="decimal" placeholder="Ex.: 5000" value="${esc(d.meta_usd || '')}">
    <label for="fMil">Custo do milheiro (R$ por 1.000 milhas)</label><input id="fMil" type="number" step="0.5" inputmode="decimal" value="${esc(d.milheiro || 17)}">
    <label for="fEmoji">Ícone</label><select id="fEmoji">${EMOJIS.map(e => `<option${e === (d.emoji || '🗽') ? ' selected' : ''}>${e}</option>`).join('')}</select>
    <div class="rodape"><button type="button" class="fantasma" value="x">Cancelar</button><button type="submit" value="ok">${v ? 'Salvar' : 'Criar viagem'}</button></div>
    ${v ? '<p style="margin-top:18px"><button type="button" class="fantasma pq" id="apagarV">Apagar esta viagem</button></p>' : ''}`, async () => {
    const reg = { nome: $('fNome').value.trim(), destino: $('fDest').value.trim(), inicio: $('fIni').value, fim: $('fFim').value, dados: { ...(v ? {} : (fotoCasal() ? { foto: fotoCasal() } : {})), ...d, orcamento: Number($('fOrc').value) || null, cotacao: Number($('fCot').value) || 5.5, milheiro: Number($('fMil').value) || 17, meta_usd: Number($('fMeta').value) || null, emoji: $('fEmoji').value } };
    if (!reg.nome) return false;
    const r = v ? await sb.from('viagens').update(reg).eq('id', v.id).select().single() : await sb.from('viagens').insert(reg).select().single();
    if (r.error) { alert('Não salvou: ' + r.error.message); return false; }
    await carregarViagens(); V = viagens.find(x => x.id === r.data.id) || V; location.hash = '#v/' + r.data.id; if (v) desenharViagem();
  });
  if (v) $('apagarV').onclick = async () => { if (!confirm('Apagar a viagem inteira, com voos, passeios e documentos?')) return; await sb.from('viagens').delete().eq('id', v.id); $('modal').close(); await carregarViagens(); location.hash = ''; };
}

/* ---------- viagem ---------- */
const ABAS = [['resumo', '🏠', 'Resumo'], ['roteiro', '📅', 'Roteiro'], ['voos', '✈️', 'Voos'], ['hospedagem', '🏨', 'Estadia'], ['passeios', '🎟️', 'Passeios'], ['gastos', '💰', 'Gastos'], ['docs', '📎', 'Docs'], ['mapa', '🗺️', 'Mapa'], ['mais', '⚙️', 'Viagem']];
function desenharViagem(silencioso) {
  if (!silencioso) fundo(V.dados.foto);
  document.body.classList.remove('inicio'); $('voltar').hidden = false; $('marca').hidden = true; $('abas').hidden = false;
  $('tTitulo').textContent = `${V.dados.emoji || '🌎'} ${V.nome}`; $('tSub').textContent = `${V.destino || ''}${V.inicio ? ' · ' + dataBR(V.inicio) + ' a ' + dataBR(V.fim) : ''}`;
  $('abas').innerHTML = ABAS.map(([id, ic, nm]) => `<button class="${id === aba ? 'on' : ''}" data-aba="${id}" aria-current="${id === aba ? 'page' : 'false'}"><span aria-hidden="true">${ic}</span>${nm}</button>`).join('');
  $('abas').querySelectorAll('[data-aba]').forEach(b => b.onclick = () => location.hash = `#v/${V.id}/${b.dataset.aba}`);
  if (silencioso && aba === 'mapa') return; // não recria o mapa a cada atualização
  ({ resumo: abaResumo, roteiro: abaRoteiro, voos: abaVoos, hospedagem: abaHosp, passeios: abaPasseios, gastos: abaGastos, docs: abaDocs, mapa: abaMapa, mais: abaMais }[aba] || abaRoteiro)();
}
const avisoHTML = it => it.dados.aviso ? `<div class="aviso" role="note"><b>⚠️ Atenção</b> ${esc(it.dados.aviso)}</div>` : '';
function botoesItem(it) { return `<div class="acoes"><button class="fantasma pq" data-ed="${it.id}">Editar</button><button class="fantasma pq" data-del="${it.id}">Apagar</button>${it.dados.lat ? `<a class="botao fantasma pq" target="_blank" rel="noopener" href="${gmaps(it)}">Abrir no Google Maps</a>` : ''}</div>`; }
const rotaURL = d => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(d.de || '')}&destination=${encodeURIComponent(d.para || '')}${d.parada ? '&waypoints=' + encodeURIComponent(d.parada) : ''}&travelmode=driving`;
const gmaps = it => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(it.dados.endereco || (it.dados.lat + ',' + it.dados.lon))}`;
function ligarAcoes() {
  tela.querySelectorAll('[data-ed]').forEach(b => b.onclick = () => { const it = itens.find(i => i.id === b.dataset.ed); formItem(it.tipo, it); });
  tela.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Confirmar?'; return; } await apagarItem(b.dataset.del); });
  tela.querySelectorAll('[data-novo]').forEach(b => b.onclick = () => formItem(b.dataset.novo, null, b.dataset.dia));
}

/* ---- Resumo (painel da viagem) ---- */
/* cada valor cai num balde: antes (já pago), falta (pagar até a viagem) ou lá (pago na viagem) */
function balde(it) {
  if (it.tipo === 'gasto') { const x = it.dados.situacao || 'Gasto lá'; return x === 'Pago antes' ? 'antes' : x === 'Pagar até a viagem' ? 'falta' : 'la'; }
  const p = it.dados.pagamento || (it.tipo === 'evento' ? 'Pagar lá' : 'Pago');
  return p === 'Pagar até a viagem' ? 'falta' : p === 'Pagar lá' ? 'la' : 'antes';
}
function totaisGastos() {
  const t = { antes: 0, falta: 0, la: 0, linhas: { antes: [], falta: [], la: [] } };
  itens.filter(i => i.tipo !== 'documento' && i.tipo !== 'cambio' && i.tipo !== 'lugar' && i.tipo !== 'sugestao').forEach(it => {
    const v = it.tipo === 'gasto' ? emReal(it.dados.valor, it.dados.moeda) : valorItem(it);
    if (v) { const b = balde(it); t[b] += v; t.linhas[b].push([it, v]); }
    const tx = emReal(it.dados.taxa_local, it.dados.moeda);
    if (tx) { t.la += tx; t.linhas.la.push([it, tx, 'taxas cobradas lá']); }
    const cc = emReal(it.dados.caucao_usd, 'USD');
    if (cc) { t.la += cc; t.linhas.la.push([it, cc, 'caução de US$ ' + it.dados.caucao_usd + ', volta depois do check-out']); }
  });
  // dólar comprado entra no orçamento (valor pago em reais, ou convertido pela cotação da viagem)
  doTipo('cambio').forEach(it => { const v = Number(it.dados.reais) || emReal(it.dados.usd, 'USD'); if (v) { t.antes += v; t.linhas.antes.push([it, v]); } });
  t.total = t.antes + t.falta + t.la;
  return t;
}
function abaResumo() {
  const agora = Date.now(), h = hojeISO(), dias = diasEntre(V.inicio, V.fim);
  const falta = V.inicio ? Math.ceil((new Date(V.inicio + 'T00:00:00') - new Date(h + 'T00:00:00')) / 864e5) : null;
  const iDia = dias.indexOf(h);
  const topo = iDia >= 0 ? `Dia ${iDia + 1} de ${dias.length} · aproveitem! 🌟` : falta > 1 ? `Faltam <b>${falta}</b> dias` : falta === 1 ? 'É amanhã! ✈️' : falta === 0 ? 'É hoje! ✈️' : 'Viagem concluída 💛';
  // próximo voo
  const voos = doTipo('voo').map(it => ({ it, p: paraUTC(it.dados.partida, fuso(it.dados.origem)) })).sort((a, b) => (a.p || 0) - (b.p || 0));
  const pv = voos.find(v => v.p && v.p > agora) || null;
  const vooHTML = pv ? (() => { const d = pv.it.dados, o = AEROPORTOS[(d.origem || '').toUpperCase()], de = AEROPORTOS[(d.destino || '').toUpperCase()];
    return `<div class="rr"><span class="cod">${esc(d.origem)}</span><span class="seta2">✈</span><span class="cod">${esc(d.destino)}</span></div>
    <div class="kv"><span><b>${diaLongo(d.partida.slice(0, 10))}</b> às <b>${horaDe(d.partida)}</b></span><span>${esc(d.companhia || '')} ${esc(d.numero || '')}</span>${d.localizador ? `<span>Reserva <b>${esc(d.localizador)}</b></span>` : ''}</div>
    <div class="dica">${esc(o ? o[0] : '')} → ${esc(de ? de[0] : '')}</div>`; })() : `<p class="mut">${voos.length ? 'Todos os voos já foram. 🏠' : 'Nenhum voo ainda.'}</p>`;
  // próxima estadia
  const hs = doTipo('hospedagem').sort((a, b) => (a.dados.checkin || '').localeCompare(b.dados.checkin || ''));
  const ph = hs.find(x => (x.dados.checkout || '9') >= h) || null;
  const hotelHTML = ph ? `<b style="font-size:17px">${esc(ph.dados.nome)}</b><div class="kv"><span>Check-in <b>${ph.dados.checkin ? dataBR(ph.dados.checkin) + ' ' + horaDe(ph.dados.checkin) : '—'}</b></span><span>Check-out <b>${ph.dados.checkout ? dataBR(ph.dados.checkout) : '—'}</b></span></div>${ph.dados.endereco ? `<div class="dica">📍 ${esc(ph.dados.endereco)}</div>` : ''}` : `<p class="mut">${hs.length ? 'Sem próxima estadia.' : 'Nenhum hotel ainda. Toque para adicionar.'}</p>`;
  // programação do dia (hoje durante a viagem, senão o 1º dia)
  const diaVer = iDia >= 0 ? h : dias[0];
  const ev = diaVer ? eventosDoDia(diaVer) : [];
  const progHTML = diaVer ? `<div class="mut" style="margin-bottom:6px">${iDia >= 0 ? 'Hoje' : 'Primeiro dia'} · ${diaLongo(diaVer)}</div>${ev.length ? ev.slice(0, 4).map(e => `<div class="lin"><span class="hora">${esc(e.h || '—')}</span><span>${esc(e.t)}</span></div>`).join('') + (ev.length > 4 ? `<div class="dica">+ ${ev.length - 4} itens</div>` : '') : '<p class="mut">Dia livre por enquanto.</p>'}` : '<p class="mut">Coloque as datas da viagem.</p>';
  // passeios
  const ps = doTipo('passeio'), feitos = ps.filter(p => p.dados.reservado).length;
  const prox = ps.filter(p => p.dados.data && p.dados.data >= h).sort((a, b) => (a.dados.data + (a.dados.hora || '')).localeCompare(b.dados.data + (b.dados.hora || '')))[0];
  const passHTML = ps.length ? `<div class="kv"><span><b>${ps.length}</b> passeios</span><span class="pilula p-ok">${feitos} reservados</span>${ps.length - feitos ? `<span class="pilula p-alerta">${ps.length - feitos} falta comprar</span>` : ''}</div>${prox ? `<div class="dica">Próximo: <b>${esc(prox.dados.nome)}</b> · ${diaLongo(prox.dados.data)}${prox.dados.hora ? ' às ' + esc(prox.dados.hora) : ''}</div>` : ''}` : '<p class="mut">Nenhum passeio ainda. Toque para adicionar.</p>';
  // gastos
  const t = totaisGastos(), orc = Number(V.dados.orcamento) || 0, pct = orc ? Math.min(100, t.total / orc * 100) : 0;
  const gastoHTML = orc ? `<div class="par"><span>${fmt(t.total)} de ${fmt(orc)}</span><b>${t.total > orc ? 'passou ' + fmt(t.total - orc) : 'sobram ' + fmt(orc - t.total)}</b></div>
    <div class="barralinha"><div class="barra" role="img" aria-label="${Math.round(t.total / orc * 100)}% do orçamento"><i class="${t.total > orc ? 'estourou' : ''}" style="width:${pct}%"></i></div><b class="pct${t.total > orc ? ' estourou' : ''}">${(t.total / orc * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b></div>
    <div class="kv"><span>✅ Antes <b>${fmt(t.antes)}</b></span><span>⏳ Falta pagar <b>${fmt(t.falta)}</b></span><span>${emo()} Lá <b>${fmt(t.la)}</b></span><span><button class="fantasma pq" data-orc>Mudar orçamento</button></span></div>`
    : `<div class="par"><span>Total até agora</span><b>${fmt(t.total)}</b></div><p class="dica">Defina o orçamento máximo da viagem:</p>`;
  const docs = doTipo('documento').length, off = JSON.parse(localStorage.getItem('docsOffline') || '[]').filter(id => itens.some(i => i.id === id)).length;
  tela.innerHTML = `<section class="cartao hero"><span class="falta">${topo}</span><h2>${esc(V.nome)}</h2><span class="mut">${esc(V.destino || '')} · ${dataBR(V.inicio)} a ${dataBR(V.fim)} · ${dias.length} dias</span></section>
  <div class="painel">
    <article class="cartao bloco" data-ir="voos" tabindex="0" role="link"><h3>✈️ Próximo voo</h3>${vooHTML}</article>
    <article class="cartao bloco" data-ir="hospedagem" tabindex="0" role="link"><h3>🏨 Estadia</h3>${hotelHTML}</article>
    <article class="cartao bloco" data-ir="roteiro" tabindex="0" role="link"><h3>📅 Programação</h3>${progHTML}</article>
    <article class="cartao bloco" data-ir="passeios" tabindex="0" role="link"><h3>🎟️ Passeios</h3>${passHTML}</article>
    <article class="cartao bloco largo" data-ir="gastos" tabindex="0" role="link"><h3>💰 Gastos</h3>${gastoHTML}
      <form id="orcForm" class="linha"${orc ? ' hidden' : ''}><input id="orcVal" type="number" inputmode="decimal" placeholder="Ex.: 30000" aria-label="Orçamento máximo em reais" value="${orc || ''}" style="flex:3 1 160px"><button style="flex:1 1 90px">Salvar</button></form></article>
    <article class="cartao bloco" data-ir="docs" tabindex="0" role="link"><h3>📎 Documentos</h3><div class="kv"><span><b>${docs}</b> documentos</span><span>${off ? `<b>${off}</b> guardados no celular` : 'nenhum guardado no celular ainda'}</span></div></article>
  </div>`;
  tela.querySelectorAll('[data-ir]').forEach(c => { const ir = e => { if (e.target.closest('form,button,input')) return; location.hash = `#v/${V.id}/${c.dataset.ir}`; }; c.onclick = ir; c.onkeydown = e => { if (e.key === 'Enter' && e.target === c) ir(e); }; });
  tela.querySelectorAll('[data-irit]').forEach(x => x.onclick = () => location.hash = `#v/${V.id}/${x.dataset.irit}`);
  const ob = tela.querySelector('[data-orc]'); if (ob) ob.onclick = () => { $('orcForm').hidden = false; $('orcVal').focus(); };
  $('orcForm').onsubmit = async e => { e.preventDefault(); const v = Number($('orcVal').value) || null; V.dados = { ...V.dados, orcamento: v }; await sb.from('viagens').update({ dados: V.dados }).eq('id', V.id); abaResumo(); };
}

/* ---- Roteiro (calendário dia a dia) ---- */
function eventosDoDia(d) {
  const ev = [];
  doTipo('voo').forEach(it => { if ((it.dados.partida || '').startsWith(d)) ev.push({ h: horaDe(it.dados.partida), t: `✈️ Voo ${it.dados.numero || ''} ${it.dados.origem || ''} → ${it.dados.destino || ''}`, it }); if ((it.dados.chegada || '').startsWith(d) && !(it.dados.partida || '').startsWith(d)) ev.push({ h: horaDe(it.dados.chegada), t: `🛬 Chegada em ${it.dados.destino}`, it, semValor: 1 }); });
  doTipo('hospedagem').forEach(it => { if ((it.dados.checkin || '').startsWith(d)) ev.push({ h: horaDe(it.dados.checkin), t: `🏨 Check-in · ${it.dados.nome}`, it }); if ((it.dados.checkout || '').startsWith(d)) ev.push({ h: horaDe(it.dados.checkout), t: `🧳 Check-out · ${it.dados.nome}`, it, semValor: 1 }); });
  doTipo('carro').forEach(it => { if ((it.dados.retirada || '').startsWith(d)) ev.push({ h: horaDe(it.dados.retirada), t: `🚗 Retirar carro · ${it.dados.locadora || ''}`, it }); if ((it.dados.devolucao || '').startsWith(d)) ev.push({ h: horaDe(it.dados.devolucao), t: `🚗 Devolver carro`, it, semValor: 1 }); });
  doTipo('rota').forEach(it => { if (it.dados.data === d) ev.push({ h: it.dados.hora || '', t: `🛣️ Estrada: ${it.dados.titulo || ''}${it.dados.tempo ? ' · ' + it.dados.tempo : ''}`, it }); });
  doTipo('passeio').forEach(it => { if (it.dados.data === d) ev.push({ h: it.dados.hora || '', t: `🎟️ ${it.dados.nome}${it.dados.reservado ? ' ✅' : ''}`, it }); });
  doTipo('evento').forEach(it => { if (it.dados.data === d) ev.push({ h: it.dados.hora || '', t: it.dados.titulo, it }); });
  return ev.sort((a, b) => (a.h || '99').localeCompare(b.h || '99'));
}
function abaRoteiro() {
  const dias = diasEntre(V.inicio, V.fim), h = hojeISO();
  tela.innerHTML = `<div class="cab"><h2>Roteiro dia a dia</h2></div>` + (dias.length ? dias.map((d, i) => {
    const ev = eventosDoDia(d), custo = ev.filter(e => !e.semValor).reduce((s, e) => s + valorItem(e.it), 0);
    const gastoDia = doTipo('gasto').filter(g => g.dados.data === d && g.dados.situacao !== 'Previsto').reduce((s, g) => s + emReal(g.dados.valor, g.dados.moeda), 0);
    return `<section class="cartao dia${d === h ? ' hoje' : ''}" id="dia-${d}"><div class="dcab"><h3>Dia ${i + 1} · ${diaLongo(d)}</h3><span class="mut">${custo ? 'previsto ' + fmt(custo) : ''}${gastoDia ? ' · gasto ' + fmt(gastoDia) : ''}</span></div>
      ${ev.length ? ev.map(e => `<div class="ev"><span class="hora">${esc(e.h || '—')}</span><div><div>${esc(e.t)}</div>${e.it.dados.endereco ? `<a class="mut" style="font-size:13px" target="_blank" rel="noopener" href="${gmaps(e.it)}">📍 ${esc(e.it.dados.endereco)}</a>` : ''}</div><span class="val">${e.semValor ? '' : esc(valorDe(e.it))}${e.it.tipo === 'evento' ? `<br><button class="fantasma pq" data-ed="${e.it.id}" aria-label="Editar ${esc(e.t)}">✏️</button>` : ''}</span></div>`).join('') : '<p class="mut" style="margin:0">Dia livre por enquanto.</p>'}
      <div class="acoes" style="margin-top:10px"><button class="fantasma pq" data-novo="evento" data-dia="${d}">+ Adicionar neste dia</button></div></section>`;
  }).join('') : '<div class="cartao vazio">Coloque as datas de ida e volta na aba ⚙️ Viagem.</div>');
  ligarAcoes();
  const hoje = $('dia-' + h); if (hoje) hoje.scrollIntoView({ block: 'start' });
}

/* ---- Voos ---- */
function abaVoos() {
  const voos = doTipo('voo').map(it => ({ it, p: paraUTC(it.dados.partida, fuso(it.dados.origem)), c: paraUTC(it.dados.chegada, fuso(it.dados.destino)) })).sort((a, b) => (a.p || Infinity) - (b.p || Infinity));
  let html = `<div class="cab"><h2>Voos</h2><button data-novo="voo">+ Voo</button></div><div class="lista">`;
  if (!voos.length) html += '<div class="cartao vazio">Nenhum voo ainda. Adicione cada trecho separado (ex.: GRU → JFK) e eu calculo as conexões.</div>';
  const grupo = v => { const dt = (v.it.dados.partida || '').slice(0, 10); if (!dt || !V.inicio || !V.fim) return ''; const ini = new Date(V.inicio + 'T12:00:00'), fim = new Date(V.fim + 'T12:00:00'), x = new Date(dt + 'T12:00:00');
    return x <= new Date(+ini + 2 * 864e5) ? 'ida' : x >= new Date(+fim - 2 * 864e5) ? 'volta' : 'durante'; };
  const TIT = { ida: '🛫 Ida', durante: '🔁 Durante a viagem', volta: '🛬 Volta' };
  let ultimoGrupo = null;
  voos.forEach((v, i) => {
    const g = grupo(v); if (g && g !== ultimoGrupo) { const doG = voos.filter(x => grupo(x) === g); html += `<div class="secao"><h3>${TIT[g]}</h3><span class="mut">${doG.length} ${doG.length > 1 ? 'voos' : 'voo'} · ${dataBR(doG[0].it.dados.partida)}${doG.length > 1 ? ' a ' + dataBR(doG[doG.length - 1].it.dados.chegada || doG[doG.length - 1].it.dados.partida) : ''}</span></div>`; ultimoGrupo = g; }
    const d = v.it.dados, o = AEROPORTOS[(d.origem || '').toUpperCase()], de = AEROPORTOS[(d.destino || '').toUpperCase()];
    const dur = v.p && v.c ? (v.c - v.p) / 60000 : null;
    html += `<article class="cartao item voo${d.aviso ? ' com-aviso' : ''}">${avisoHTML(v.it)}<span class="mut">${esc(d.companhia || '')} ${esc(d.numero || '')}${d.partida ? ' · ' + diaLongo(d.partida.slice(0, 10)) : ''}</span>
      <div class="rota"><div><div class="cod">${esc((d.origem || '???').toUpperCase())}</div><div class="mut" style="font:14px Inter">${[horaDe(d.partida), esc(o ? o[0] : '')].filter(Boolean).join(' · ')}</div></div>
      <div class="seta"><span>${duracao(dur)}</span></div>
      <div style="text-align:right"><div class="cod">${esc((d.destino || '???').toUpperCase())}</div><div class="mut" style="font:14px Inter">${[horaDe(d.chegada), esc(de ? de[0] : '')].filter(Boolean).join(' · ')}</div></div></div>
      <div class="kv">${d.terminal ? `<span>Terminal <b>${esc(d.terminal)}</b></span>` : ''}${d.assento ? `<span>Assentos <b>${esc(d.assento)}</b></span>` : ''}${d.localizador ? `<span>Reserva <b>${esc(d.localizador)}</b></span>` : ''}${d.bagagem ? `<span>🧳 ${esc(d.bagagem)}</span>` : ''}${!(d.valor || d.milhas) && d.localizador && voos.some(x => x.it !== v.it && x.it.dados.localizador === d.localizador && (x.it.dados.valor || x.it.dados.milhas)) ? `<span class="pilula p-ok">✔ incluído na reserva ${esc(d.localizador)}</span>` : ''}${(d.valor || d.milhas) ? `<span><b>${esc(valorDe(v.it))}</b> (casal, reserva inteira)${d.milhas ? ` · ${Number(d.milhas).toLocaleString('pt-BR')} milhas × R$ ${milheiro()} + taxa ${fmt(d.taxa || 0)}` : ''}</span>` : ''}</div>
      ${(!o || !de) ? `<p class="dica">⚠️ Não conheço o fuso de ${esc(!o ? d.origem : d.destino)}: os horários aparecem como estão, sem converter.</p>` : ''}
      ${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap">${esc(d.notas)}</p>` : ''}
      ${(V.dados.vip || {})[(d.origem || '').toUpperCase()] ? `<details class="vipbox"><summary>🛋️ Salas VIP em ${esc((d.origem || '').toUpperCase())}</summary><p>${esc(V.dados.vip[(d.origem || '').toUpperCase()])}</p></details>` : `<div class="acoes"><a class="botao fantasma pq" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent('salas vip aeroporto ' + (d.origem || ''))}">🛋️ Salas VIP em ${esc((d.origem || '').toUpperCase())}</a></div>`}
      ${botoesItem(v.it)}</article>`;
    const prox = voos[i + 1];
    if (prox && v.c && prox.p && grupo(prox) === g && (prox.it.dados.origem || '').toUpperCase() === (d.destino || '').toUpperCase()) {
      const gap = (prox.p - v.c) / 60000;
      if (gap > 0 && gap < 24 * 60) {
        const entraEUA = de && de[5] === 'US' && o && o[5] !== 'US';
        const curta = gap < (entraEUA ? 150 : 90), mt = gap < 60;
        const vip = (V.dados.vip || {})[(d.destino || '').toUpperCase()];
        html += `<div class="conexao"><span class="pilula ${mt ? 'p-perigo' : curta ? 'p-alerta' : 'p-mar'}">Conexão em ${esc((d.destino || '').toUpperCase())}: ${duracao(gap)}</span>
          ${mt ? ' <b>muito curta!</b>' : curta ? ' atenção, é curta' : ''}
          ${entraEUA ? '<div class="dica">🇺🇸 Primeira entrada nos EUA: tem imigração, retirar e despachar as malas de novo. Contem com 2h a 2h30.</div>' : ''}
          ${gap >= 120 ? `<div class="dica">🛋️ Dá tempo de sala VIP. ${vip ? 'As salas que vocês podem usar estão no cartão do próximo voo, logo abaixo ↓' : `<a target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent('salas vip aeroporto ' + d.destino)}">Ver salas VIP em ${esc(d.destino)}</a>`}</div>` : ''}</div>`;
      }
    }
  });
  tela.innerHTML = html + '</div>'; ligarAcoes();
}

/* ---- Hospedagem (e carro) ---- */
function abaHosp() {
  const hs = doTipo('hospedagem').sort((a, b) => (a.dados.checkin || '').localeCompare(b.dados.checkin || ''));
  const cs = doTipo('carro');
  tela.innerHTML = `<div class="cab"><h2>Hospedagem</h2><button data-novo="hospedagem">+ Hospedagem</button></div><div class="lista">
  ${hs.length ? hs.map(it => { const d = it.dados, n = d.checkin && d.checkout ? Math.round((new Date(d.checkout.slice(0, 10)) - new Date(d.checkin.slice(0, 10))) / 864e5) : null;
    return `<article class="cartao item${d.aviso ? ' com-aviso' : ''}"><h3>🏨 ${esc(d.nome)}${d.aviso ? ' <span class="marca-aviso" aria-label="tem aviso">⚠️</span>' : ''}</h3>${avisoHTML(it)}<div class="kv"><span>Check-in <b>${d.checkin ? dataBR(d.checkin) + ' ' + horaDe(d.checkin) : '—'}</b></span><span>Check-out <b>${d.checkout ? dataBR(d.checkout) + ' ' + horaDe(d.checkout) : '—'}</b></span>${n ? `<span><b>${n}</b> ${n === 1 ? 'noite' : 'noites'}</span>` : ''}${d.reserva ? `<span>Reserva <b>${esc(d.reserva)}</b></span>` : ''}${d.valor ? `<span>${esc(valorDe(it))}${n ? ' · ' + fmt(emReal(d.valor, d.moeda) / n) + '/noite' : ''}</span>` : ''}${d.valor ? `<span class="pilula ${balde(it) === 'antes' ? 'p-ok' : 'p-alerta'}">${balde(it) === 'antes' ? '✅ Pago' : balde(it) === 'falta' ? '⏳ Pagar' + (d.pagar_ate ? ' até ' + dataBR(d.pagar_ate) : ' até a viagem') : emo() + ' Pagar lá'}</span>` : ''}${d.taxa_local ? `<span>+ taxas lá <b>${esc(fmt(d.taxa_local, d.moeda || 'BRL'))}</b></span>` : ''}${d.caucao_usd ? `<span>+ caução <b>${esc(fmt(d.caucao_usd, 'USD'))}</b> (≈ ${esc(fmt(emReal(d.caucao_usd, 'USD')))}, volta depois)</span>` : ''}</div>
    ${d.endereco ? `<div class="mut">📍 ${esc(d.endereco)}</div>` : ''}${d.telefone ? `<a href="tel:${esc(d.telefone)}">📞 ${esc(d.telefone)}</a>` : ''}${d.link ? `<a target="_blank" rel="noopener" href="${esc(d.link)}">🔗 Ver reserva</a>` : ''}
    ${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap">${esc(d.notas)}</p>` : ''}${botoesItem(it)}</article>`; }).join('') : '<div class="cartao vazio">Nenhuma hospedagem ainda.</div>'}</div>
  <div class="cab" style="margin-top:22px"><h2>Aluguel de carro</h2><button class="fantasma" data-novo="carro">+ Carro</button></div><div class="lista">
  ${cs.map(it => { const d = it.dados; return `<article class="cartao item${d.aviso ? ' com-aviso' : ''}"><h3>🚗 ${esc(d.locadora || 'Carro')}${d.aviso ? ' <span class="marca-aviso" aria-label="tem aviso">⚠️</span>' : ''}</h3>${avisoHTML(it)}<div class="kv"><span>Retirada <b>${d.retirada ? dataBR(d.retirada) + ' ' + horaDe(d.retirada) : '—'}</b> ${esc(d.local_retirada || '')}</span><span>Devolução <b>${d.devolucao ? dataBR(d.devolucao) + ' ' + horaDe(d.devolucao) : '—'}</b> ${esc(d.local_devolucao || '')}</span>${d.reserva ? `<span>Reserva <b>${esc(d.reserva)}</b></span>` : ''}${d.valor ? `<span>${esc(valorDe(it))}${d.moeda && d.moeda !== 'BRL' ? ' (≈ ' + fmt(valorItem(it)) + ')' : ''}</span><span class="pilula ${balde(it) === 'antes' ? 'p-ok' : 'p-alerta'}">${balde(it) === 'antes' ? '✅ Pago' : balde(it) === 'falta' ? '⏳ Pagar' + (d.pagar_ate ? ' até ' + dataBR(d.pagar_ate) : ' até a viagem') : emo() + ' Pagar lá'}</span>` : ''}</div>${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap">${esc(d.notas)}</p>` : ''}${botoesItem(it)}</article>`; }).join('') || '<p class="mut">Sem carro nesta viagem.</p>'}</div>
  ${rotasHTML()}`;
  ligarAcoes();
}

function rotasHTML() {
  const rs = doTipo('rota').sort((a, b) => ((a.dados.data || '') + (a.dados.hora || '')).localeCompare((b.dados.data || '') + (b.dados.hora || '')));
  if (!rs.length && !doTipo('carro').length) return '';
  return `<div class="cab" style="margin-top:22px"><h2>🛣️ Rotas de carro</h2><button class="fantasma" data-novo="rota">+ Rota</button></div><div class="lista">${rs.map(it => { const d = it.dados;
    return `<article class="cartao item rota"><span class="mut">${d.data ? diaLongo(d.data) : ''}${d.hora ? ' · saída ' + esc(d.hora) : ''}</span><h3>🚗 ${esc(d.titulo || '')}</h3>
    <div class="kv">${d.distancia ? `<span>📏 <b>${esc(d.distancia)}</b></span>` : ''}${d.tempo ? `<span>⏱️ <b>${esc(d.tempo)}</b></span>` : ''}${d.valor ? `<span>💵 Pedágios ≈ <b>${esc(fmt(d.valor, d.moeda || 'BRL'))}</b></span>` : ''}</div>
    ${d.parada ? `<div class="dica">📍 Parada sugerida: <b>${esc(d.parada)}</b></div>` : ''}
    ${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap">${esc(d.notas)}</p>` : ''}
    <div class="acoes"><a class="botao pq" target="_blank" rel="noopener" href="${rotaURL(d)}">🗺️ Abrir rota no Google Maps</a></div>${botoesItem(it)}</article>`; }).join('') || '<div class="cartao vazio">Nenhuma rota ainda.</div>'}</div>`;
}

/* ---- Passeios ---- */
function abaPasseios() {
  const ps = doTipo('passeio').sort((a, b) => ((a.dados.data || '9') + (a.dados.hora || '')).localeCompare((b.dados.data || '9') + (b.dados.hora || '')));
  tela.innerHTML = `<div class="cab"><h2>Passeios</h2><button data-novo="passeio">+ Passeio</button></div><div class="lista">
  ${ps.length ? ps.map(it => { const d = it.dados; return `<article class="cartao item${d.aviso ? ' com-aviso' : ''}"><h3>🎟️ ${esc(d.nome)}${d.aviso ? ' ⚠️' : ''}</h3>${avisoHTML(it)}<div class="kv"><span><b>${d.data ? diaLongo(d.data) : 'sem dia ainda'}</b>${d.hora ? ' às ' + esc(d.hora) : ''}</span><span class="pilula ${d.reservado ? 'p-ok' : 'p-alerta'}">${d.reservado ? '✅ Reservado' : 'Falta comprar'}</span>${d.valor ? `<span>${esc(valorDe(it))}</span>` : ''}</div>
    ${d.endereco ? `<div class="mut">📍 ${esc(d.endereco)}</div>` : ''}${d.link ? `<a target="_blank" rel="noopener" href="${esc(d.link)}">🔗 Link</a>` : ''}${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap">${esc(d.notas)}</p>` : ''}${botoesItem(it)}</article>`; }).join('') : '<div class="cartao vazio">Nenhum passeio ainda. Coloque os lugares que vocês querem conhecer: dá para deixar sem dia e decidir depois.</div>'}</div>
  ${sugestoesHTML()}${lugaresHTML()}`;
  ligarAcoes(); ligarLugares(); ligarSugestoes();
}
/* ---- Sugestões do roteiro (dia a dia, com fotos) ---- */
const abertasSug = new Set();
const CID_SUG = { ny: '🗽', newport: '⛵', boston: '🦞', philly: '🔔', dc: '🏛️' };
function rotaSug(d) {
  const ps = []; d.paradas.forEach(p => { if (p.endereco && ps[ps.length - 1] !== p.endereco) ps.push(p.endereco); });
  if (ps.length < 2) return '';
  let u = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(ps[0])}&destination=${encodeURIComponent(ps[ps.length - 1])}`;
  if (ps.length > 2) u += '&waypoints=' + encodeURIComponent(ps.slice(1, -1).slice(0, 8).join('|'));
  return u + '&travelmode=' + (d.modo === 'driving' ? 'driving' : 'walking');
}
function sugestoesHTML() {
  const ss = doTipo('sugestao').sort((a, b) => (a.dados.data || '').localeCompare(b.dados.data || ''));
  if (!ss.length) return '';
  return `<div class="cab" style="margin-top:22px"><h2>💡 Sugestões do roteiro</h2></div>
  <p class="dica" style="margin-top:-6px">Um dia por cartão, com horários, fotos, pausas e a rota pronta no Google Maps. Toque num dia para abrir. Gostou? <b>📅 Colocar no Roteiro</b> passa o dia para a aba Roteiro.</p>
  <div class="lista">${ss.map(it => { const d = it.dados, e = d.estrada;
    const li = xs => (xs || []).map(x => `<li>${esc(x)}</li>`).join('');
    let n = 0;
    const ps = d.paradas.map(p => p.tipo === 'parada' ? (n++, `<li class="sg-parada${p.marina ? ' marina' : ''}"><span class="sg-num">${n}</span><img class="sg-th" data-foto="${esc(p.foto)}" alt=""><div><div class="sg-hora">${esc(p.hora)}${p.preco ? ` · <span class="sg-preco">${esc(p.preco)}</span>` : ''}</div><b>${esc(p.nome)}</b>${p.marina ? ' <span class="sg-tagm">salvo pela Marina</span>' : ''}<p>${esc(p.texto)}</p>${p.endereco ? `<a class="sg-lk" target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.endereco)}">📍 Ver no mapa</a>` : ''}</div></li>`)
      : `<li class="sg-mini ${p.tipo}"><span>${{ saida: '🚪', volta: '🏨', pausa: '💕' }[p.tipo]}</span><span class="sg-hora">${esc(p.hora)}</span><b>${esc(p.nome)}</b>${p.texto ? `<span class="mut">· ${esc(p.texto)}</span>` : ''}</li>`).join('');
    const est = e ? `<div class="sg-estrada"><b>🚗 Guia de estrada</b><div class="sg-eg"><span><small>Saída</small>${esc(e.saida)}</span><span><small>Chegada</small>${esc(e.chegada)}</span><span><small>Distância</small>${esc(e.dist)}</span></div>
      <h5>🛣️ Rota recomendada</h5><p>${esc(e.rota)}</p><h5>💵 Pedágios</h5><ul>${li(e.pedagios)}</ul><h5>☕ Paradas</h5><ul>${li(e.paradas)}</ul><h5>⛽ Combustível</h5><p>${esc(e.combustivel)}</p></div>` : '';
    const rt = rotaSug(d);
    return `<details class="cartao sg-dia" data-sug="${it.id}"${abertasSug.has(it.id) ? ' open' : ''}><summary><img class="sg-capa" data-foto="${esc(d.capa)}" alt=""><span class="sg-sum"><small>${CID_SUG[d.cidade] || ''} ${esc(d.rotulo)}${d.aplicado ? ' · ✓ no Roteiro' : ''}</small><b>${esc(d.titulo)}</b></span></summary>
    ${d.clima ? `<p class="sg-clima">❄️ ${esc(d.clima)}</p>` : ''}<div class="sg-transp">${esc(d.transp)}</div>${est}<ol class="sg-lista">${ps}</ol>
    <div class="acoes">${rt ? `<a class="botao pq" target="_blank" rel="noopener" href="${rt}">🗺️ Rota do dia no Google Maps</a>` : ''}<button class="fantasma pq" data-aplicar="${it.id}">${d.aplicado ? '✓ Já está no Roteiro' : '📅 Colocar no Roteiro'}</button></div></details>`; }).join('')}</div>
  <p class="dica">Fotos: Unsplash. Preços de 2026, aproximados.</p>`;
}
async function fotosSug(raiz) {
  const imgs = [...raiz.querySelectorAll('img[data-foto]')].filter(i => !i.src && i.dataset.foto);
  const falta = [...new Set(imgs.map(i => i.dataset.foto).filter(c => !(assinadas[c] && assinadas[c].ate > Date.now() + 864e5)))];
  if (falta.length) { const { data } = await sb.storage.from('docs').createSignedUrls(falta, 7 * 864e5 / 1000);
    (data || []).forEach(x => { if (x.signedUrl) assinadas[x.path] = { url: x.signedUrl, ate: Date.now() + 7 * 864e5 }; });
    try { localStorage.setItem('fotosAssinadas', JSON.stringify(assinadas)); } catch (_) {} }
  imgs.forEach(i => { const c = assinadas[i.dataset.foto]; if (c) i.src = c.url; });
}
function ligarSugestoes() {
  const caixa = tela.querySelectorAll('.sg-dia'); if (!caixa.length) return;
  fotosSug({ querySelectorAll: q => [...tela.querySelectorAll('.sg-capa')] });
  caixa.forEach(dt => { if (dt.open) fotosSug(dt); dt.ontoggle = () => { if (dt.open) { abertasSug.add(dt.dataset.sug); fotosSug(dt); } else abertasSug.delete(dt.dataset.sug); }; });
  tela.querySelectorAll('[data-aplicar]').forEach(b => b.onclick = async () => {
    const it = itens.find(i => i.id === b.dataset.aplicar), d = it.dados; if (d.aplicado) return;
    if (!confirm(`Colocar o dia ${d.rotulo} no Roteiro? Vão entrar ${d.paradas.filter(p => p.tipo !== 'saida' && p.tipo !== 'volta').length} programações.`)) return;
    b.disabled = true; b.textContent = 'Colocando…';
    const novos = d.paradas.filter(p => p.tipo !== 'saida' && p.tipo !== 'volta').map(p => ({ viagem_id: V.id, tipo: 'evento', dados: { titulo: (p.tipo === 'pausa' ? '💕 ' : '') + p.nome, data: d.data, hora: p.hora, endereco: p.endereco || '', notas: [p.texto, p.preco ? 'Preço: ' + p.preco : ''].filter(Boolean).join('\n'), sugestao: it.id } }));
    const { error } = await sb.from('itens').insert(novos); if (error) { alert('Não deu: ' + error.message); b.disabled = false; return; }
    const dados = { ...d, aplicado: true }; await sb.from('itens').update({ dados }).eq('id', it.id); await carregarItensSilencioso();
  });
}
/* ---- Lugares salvos (Google Maps da Marina), por categoria ---- */
let filtroLugar = '';
const emojiLugar = d => CAT_LUGAR[d.categoria] || '📌';
const linkLugar = it => it.dados.link || gmaps(it);
function lugaresHTML() {
  const ls = doTipo('lugar'); if (!ls.length) return `<div class="cab" style="margin-top:22px"><h2>📌 Lugares salvos</h2><button class="fantasma" data-novo="lugar">+ Lugar</button></div><div class="cartao vazio">Os lugares que vocês salvarem aparecem aqui, por categoria, e no mapa.</div>`;
  const cats = Object.keys(CAT_LUGAR).filter(c => ls.some(l => l.dados.categoria === c));
  const vis = ls.filter(l => !filtroLugar || l.dados.categoria === filtroLugar);
  const feitos = ls.filter(l => l.dados.visitado).length;
  return `<div class="cab" style="margin-top:22px"><h2>💡 Lugares salvos da Marina</h2><button class="fantasma" data-novo="lugar">+ Lugar</button></div>
  <p class="dica" style="margin-top:-6px">${ls.length} lugares · ${feitos} visitados. Toque numa categoria para filtrar.</p>
  <div class="chips"><button class="chip${filtroLugar ? '' : ' on'}" data-cat="">Todos</button>${cats.map(c => `<button class="chip${filtroLugar === c ? ' on' : ''}" data-cat="${esc(c)}">${CAT_LUGAR[c]} ${esc(c)} <small>${ls.filter(l => l.dados.categoria === c).length}</small></button>`).join('')}</div>
  ${cats.filter(c => !filtroLugar || c === filtroLugar).map(c => `<h3 class="cat-lugar">${CAT_LUGAR[c]} ${esc(c)}</h3><div class="lista">${vis.filter(l => l.dados.categoria === c).sort((a, b) => (a.dados.nome || '').localeCompare(b.dados.nome || '')).map(it => { const d = it.dados;
    return `<article class="cartao item lugar${d.visitado ? ' visitado' : ''}"><h3>${emojiLugar(d)} ${esc(d.nome)}${d.visitado ? ' <span class="pilula p-ok">✓ fomos</span>' : ''}</h3>${d.notas ? `<p class="nota-lugar">“${esc(d.notas)}”${d.quem ? ` <span class="mut">— ${esc(d.quem)}</span>` : ''}</p>` : ''}${d.endereco && d.endereco !== d.nome ? `<div class="mut">📍 ${esc(d.endereco)}</div>` : ''}
    <div class="acoes lugar-acoes"><a class="botao mini" target="_blank" rel="noopener" href="${esc(linkLugar(it))}">🗺️ Google Maps</a><a class="botao fantasma mini" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.lat ? d.lat + ',' + d.lon : (d.endereco || d.nome))}">🧭 Como chegar</a>${d.lat ? `<button class="fantasma mini" data-verlugar="${it.id}">📍 Ver no mapa</button>` : ''}<button class="fantasma mini" data-fomos="${it.id}">${d.visitado ? '↩️ Desmarcar' : '✅ Fomos'}</button><button class="fantasma mini" data-ed="${it.id}">Editar</button><button class="fantasma mini" data-del="${it.id}">Apagar</button></div></article>`; }).join('')}</div>`).join('')}`;
}
function ligarLugares() {
  tela.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { filtroLugar = b.dataset.cat; abaPasseios(); });
  tela.querySelectorAll('[data-fomos]').forEach(b => b.onclick = async () => { const it = itens.find(i => i.id === b.dataset.fomos); const dados = { ...it.dados, visitado: !it.dados.visitado };
    it.dados = dados; abaPasseios(); await sb.from('itens').update({ dados }).eq('id', it.id); });
  tela.querySelectorAll('[data-verlugar]').forEach(b => b.onclick = () => { focoLugar = b.dataset.verlugar; location.hash = `#v/${V.id}/mapa`; });
}
/* lugares importados sem coordenada: o próprio celular procura no mapa (OpenStreetMap), 1 por segundo, e guarda */
let localizando = false, focoLugar = null;
async function localizarLugares() {
  if (localizando || !V) return; const vid = V.id;
  const falta = doTipo('lugar').filter(l => !l.dados.lat && !l.dados.geo_tentou); if (!falta.length) return;
  localizando = true;
  for (const it of falta) {
    if (!V || V.id !== vid) break;
    const g = await geocodificar(it.dados.busca || it.dados.endereco || it.dados.nome);
    const dados = { ...it.dados, ...g, geo_tentou: true }; it.dados = dados;
    await sb.from('itens').update({ dados }).eq('id', it.id);
    await new Promise(r => setTimeout(r, 1100));
  }
  localizando = false; if (V && V.id === vid && (aba === 'mapa' || aba === 'passeios')) desenharViagem(true);
}

/* ---- Gastos ---- */
const NOME_TIPO = { lugar: '📌', rota: '🛣️', cambio: '💵', voo: '✈️', hospedagem: '🏨', carro: '🚗', passeio: '🎟️', evento: '📍', gasto: '💳' };
const nomeItem = it => { const d = it.dados; return it.tipo === 'cambio' ? `Compra de dólar · ${d.quem || ''} (US$ ${Number(d.usd || 0).toLocaleString('pt-BR')})` : it.tipo === 'voo' ? `Voo ${d.origem}→${d.destino}${d.localizador ? ' · ' + d.localizador : ''}` : d.nome || d.titulo || d.descricao || d.locadora || 'Item'; };
function metaDolarHTML() {
  const meta = Number(V.dados.meta_usd) || 0, cs = doTipo('cambio');
  if (!meta && !cs.length) return ''; const _x = cs.sort((a, b) => (b.dados.data || '').localeCompare(a.dados.data || ''));
  const usd = cs.reduce((s, c) => s + (Number(c.dados.usd) || 0), 0), brl = cs.reduce((s, c) => s + (Number(c.dados.reais) || 0), 0);
  const p = meta ? usd / meta * 100 : 0, media = usd && brl ? brl / usd : 0, us = v => fmt(v, 'USD');
  return `<section class="cartao" style="margin-top:12px"><div class="par"><span>🎯 Meta de dólar ${meta ? us(meta) : ''}</span><b>${!meta ? '' : usd >= meta ? 'meta batida! 🎉' : 'faltam ' + us(meta - usd)}</b></div>
  ${meta ? `<div class="barralinha"><div class="barra" role="img" aria-label="${Math.round(p)}% da meta de dólar"><i class="dolar" style="width:${Math.min(100, p)}%"></i></div><b class="pct">${p.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b></div>` : '<p class="dica">Defina a meta em ⚙️ Viagem → Editar dados.</p>'}
  ${usd ? `<div class="divisao">${['Thiago', 'Marina'].map(n => { const v = cs.filter(c => c.dados.quem === n).reduce((s, c) => s + (Number(c.dados.usd) || 0), 0); return `<div class="cartao"><span class="mut">${n}</span><b>${us(v)}</b><span class="dica" style="margin:0">${Math.round(v / usd * 100)}% do casal</span></div>`; }).join('')}</div>` : ''}
  <p class="dica" style="margin-top:0">${usd ? `Já compraram <b>${us(usd)}</b>${brl ? ` por <b>${fmt(brl)}</b> · média <b>R$ ${media.toFixed(2).replace('.', ',')}</b> por dólar` : ''}.` : 'Nenhuma compra de dólar registrada ainda.'} ${usd ? `Entra no orçamento como gasto antes: <b>${fmt(cs.reduce((s, c) => s + (Number(c.dados.reais) || emReal(c.dados.usd, 'USD')), 0))}</b>${brl ? '' : ` (dólar a R$ ${cot().toFixed(2).replace('.', ',')})`}.` : 'Cada compra entra no orçamento, convertida para reais.'}</p>
  <div class="acoes" style="margin-top:10px"><button class="pq" data-novo="cambio">+ Registrar compra de dólar</button></div></section>`;
}
function abaGastos() {
  const t = totaisGastos(), orc = Number(V.dados.orcamento) || 0, pct = orc ? Math.min(100, t.total / orc * 100) : 0, total = t.total;
  const bloco = (k, tit, sub) => { const L = t.linhas[k].sort((a, b) => b[1] - a[1]);
    return `<section class="cartao" style="margin-top:12px"><div class="par"><h3 style="margin:0">${tit}</h3><b class="vt">${fmt(t[k])}</b></div><p class="dica" style="margin-top:0">${sub}</p>
    ${L.length ? L.map(([it, v, obs]) => `<div class="par lin2"><span>${NOME_TIPO[it.tipo] || ''} ${esc(nomeItem(it))}${obs ? ` <span class="mut">(${obs})</span>` : ''}${k === 'falta' && it.dados.pagar_ate ? ` <span class="pilula p-alerta">até ${dataBR(it.dados.pagar_ate)}</span>` : ''}</span><b>${fmt(v)}</b></div>`).join('') : '<p class="mut" style="margin:0">Nada aqui ainda.</p>'}</section>`; };
  tela.innerHTML = `<div class="cab"><h2>Gastos</h2><button data-novo="gasto">+ Gasto</button></div>
  <div class="tot"><div class="cartao"><span class="mut">✅ Gastos antes</span><b>${fmt(t.antes)}</b><span class="dica" style="margin:0">já pago</span></div><div class="cartao"><span class="mut">⏳ Falta pagar</span><b>${fmt(t.falta)}</b><span class="dica" style="margin:0">até a viagem</span></div><div class="cartao"><span class="mut">${emo()} Gastos lá</span><b>${fmt(t.la)}</b><span class="dica" style="margin:0">na viagem</span></div><div class="cartao"><span class="mut">Total</span><b>${fmt(total)}</b><span class="dica" style="margin:0">≈ ${fmt(total / cot(), 'USD')}</span></div></div>
  ${orc ? `<div class="cartao" style="margin-top:12px"><div class="par"><span>Orçamento ${fmt(orc)}</span><b>${total > orc ? 'passou ' + fmt(total - orc) : 'sobram ' + fmt(orc - total)}</b></div><div class="barralinha"><div class="barra" role="img" aria-label="${Math.round(total / orc * 100)}% do orçamento"><i class="${total > orc ? 'estourou' : ''}" style="width:${pct}%"></i></div><b class="pct${total > orc ? ' estourou' : ''}">${(total / orc * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</b></div></div>` : '<p class="dica">Dica: defina o orçamento no Resumo.</p>'}
  ${metaDolarHTML()}
  ${bloco('antes', '✅ Gastos antes', 'O que já está pago.')}
  ${bloco('falta', '⏳ Falta pagar até a viagem', 'Reservado, mas ainda não pago.')}
  ${bloco('la', emo() + ' Gastos lá', 'Taxas cobradas no local e o que vocês gastarem na viagem.')}
  <p class="dica">Dólar usado: R$ ${cot().toFixed(2)} · milheiro R$ ${milheiro()} (mudam em ⚙️ Viagem → Editar dados).</p>
  <h3 style="margin-top:18px">Lançamentos avulsos</h3><div class="lista">${doTipo('gasto').sort((a, b) => (b.dados.data || '').localeCompare(a.dados.data || '')).map(it => { const d = it.dados; return `<article class="cartao item"><div class="par"><b>${esc(d.descricao)}</b><b>${esc(valorDe(it))}</b></div><div class="kv"><span>${d.data ? dataBR(d.data) : ''}</span><span>${esc(d.categoria || '')}</span>${d.pagou ? `<span>pagou: ${esc(d.pagou)}</span>` : ''}<span class="pilula">${esc(d.situacao || 'Gasto lá')}</span></div>${botoesItem(it)}</article>`; }).join('') || '<div class="cartao vazio">Durante a viagem, lance aqui cada gasto (jantar, Uber, compras…).</div>'}</div>`;
  ligarAcoes();
}

/* ---- Documentos ---- */
const CACHE_DOCS = 'nnm-docs';
const PASTAS = { 'Hospedagem': '🏨 Vouchers dos hotéis', 'Passagem': '✈️ Passagens', 'Aluguel de carro': '🚗 Aluguel de carro', 'Seguro viagem': '🛡️ Seguro viagem', 'Ingresso': '🎟️ Ingressos', 'Passaporte / visto': '🛂 Passaporte e visto', 'Outro': '📁 Outros' };
const pastasAbertas = new Set();
async function abaDocs() {
  const docs = doTipo('documento').sort((a, b) => (a.dados.categoria || '').localeCompare(b.dados.categoria || ''));
  const salvos = new Set(JSON.parse(localStorage.getItem('docsOffline') || '[]'));
  tela.innerHTML = `<div class="cab"><h2>Documentos</h2><button id="addDoc">+ Documento</button></div>
  <p class="dica">Vouchers, passagens, reservas, seguro, passaporte… Toque em <b>📥 Guardar no celular</b> para abrir mesmo sem internet lá fora.</p>
  <div class="lista">${docs.length ? (() => {
    const grupos = {}; docs.forEach(it => (grupos[it.dados.categoria || 'Outro'] ||= []).push(it));
    const card = (it, dentro) => { const d = it.dados; return `<article class="cartao item${dentro ? ' doc-dentro' : ''}"><div class="par"><b>📄 ${esc(d.nome)}</b>${dentro ? '' : `<span class="pilula">${esc(d.categoria || 'Outro')}</span>`}</div>${d.notas ? `<p class="mut" style="margin:4px 0 0;white-space:pre-wrap;font-size:14px">${esc(d.notas).replace(/(\+\d[\d ]{8,}\d|0800[\d ]{6,}\d)/g, m => `<a href="tel:${m.replace(/ /g, '')}">${m}</a>`)}</p>` : ''}
    <div class="acoes"><button class="pq" data-abrir="${it.id}">Abrir</button><button class="fantasma pq" data-off="${it.id}">${salvos.has(it.id) ? '✅ No celular' : '📥 Guardar no celular'}</button><button class="fantasma pq" data-del="${it.id}">Apagar</button></div></article>`; };
    return Object.entries(grupos).map(([cat, ls]) => ls.length < 2 ? card(ls[0]) : `<details class="cartao pasta" data-pasta="${esc(cat)}"${pastasAbertas.has(cat) ? ' open' : ''}><summary><span><b>${PASTAS[cat] || '📁 ' + esc(cat)}</b><span class="mut"> · ${ls.length} arquivos</span></span><span class="acessar">Acessar ›</span></summary><div class="lista" style="margin-top:12px">${ls.map(it => card(it, true)).join('')}</div></details>`).join('');
  })() : '<div class="cartao vazio">Nenhum documento ainda.</div>'}</div>
  <input type="file" id="arqDoc" hidden accept="application/pdf,image/*">`;
  $('addDoc').onclick = () => formDoc();
  tela.querySelectorAll('[data-pasta]').forEach(p => p.ontoggle = () => p.open ? pastasAbertas.add(p.dataset.pasta) : pastasAbertas.delete(p.dataset.pasta));
  tela.querySelectorAll('[data-abrir]').forEach(b => b.onclick = () => abrirDoc(itens.find(i => i.id === b.dataset.abrir)));
  tela.querySelectorAll('[data-off]').forEach(b => b.onclick = async () => { b.textContent = 'Guardando…'; await guardarDoc(itens.find(i => i.id === b.dataset.off)); abaDocs(); });
  ligarAcoes();
}
function formDoc() {
  abrirModal(`<h2>Novo documento</h2><label for="dNome">Nome</label><input id="dNome" placeholder="Ex.: Voucher hotel, Passagem ida">
    <label for="dCat">Tipo</label><select id="dCat">${DOC_CATEGORIAS.map(c => `<option>${c}</option>`).join('')}</select>
    <label for="dArq">Arquivo (PDF ou foto)</label><input id="dArq" type="file" accept="application/pdf,image/*" required>
    <p class="dica" id="dMsg"></p>
    <div class="rodape"><button type="button" class="fantasma" value="x">Cancelar</button><button type="submit" value="ok">Enviar</button></div>`, async () => {
    const f = $('dArq').files[0]; if (!f) return false;
    $('dMsg').textContent = 'Enviando…';
    const nomeSeguro = f.name.normalize('NFD').replace(/[^\w.-]+/g, '_').slice(-80), caminho = `${V.id}/${crypto.randomUUID()}-${nomeSeguro}`;
    const { error } = await sb.storage.from('docs').upload(caminho, f, { contentType: f.type || 'application/octet-stream' });
    if (error) { $('dMsg').textContent = 'Não enviou: ' + error.message; return false; }
    await sb.from('itens').insert({ viagem_id: V.id, tipo: 'documento', dados: { nome: $('dNome').value.trim() || f.name, categoria: $('dCat').value, caminho, tipo_arquivo: f.type, tamanho: f.size } });
    await carregarItensSilencioso();
  });
}
async function blobDoc(it) {
  const c = await caches.open(CACHE_DOCS), k = '/doc-offline/' + it.id, emCache = await c.match(k);
  if (emCache) return emCache.blob();
  const { data, error } = await sb.storage.from('docs').createSignedUrl(it.dados.caminho, 3600);
  if (error) throw error;
  const r = await fetch(data.signedUrl); if (!r.ok) throw new Error('não baixou');
  return r.blob();
}
async function abrirDoc(it) {
  const jan = window.open('', '_blank');
  try { const b = await blobDoc(it); const u = URL.createObjectURL(new Blob([b], { type: it.dados.tipo_arquivo || b.type })); if (jan) jan.location = u; else location.href = u; }
  catch (e) { if (jan) jan.close(); alert(navigator.onLine ? 'Não deu para abrir: ' + (e.message || e) : 'Sem internet e este documento não foi guardado no celular.'); }
}
async function guardarDoc(it) {
  try {
    const { data } = await sb.storage.from('docs').createSignedUrl(it.dados.caminho, 600);
    const r = await fetch(data.signedUrl); const c = await caches.open(CACHE_DOCS); await c.put('/doc-offline/' + it.id, r);
    const s = new Set(JSON.parse(localStorage.getItem('docsOffline') || '[]')); s.add(it.id); localStorage.setItem('docsOffline', JSON.stringify([...s]));
  } catch (e) { alert('Não deu para guardar: ' + (e.message || e)); }
}

/* ---- Mapa ---- */
function paradas() { // hotéis em ordem: são as paradas da viagem
  return doTipo('hospedagem').filter(h => h.dados.lat && h.dados.lon).sort((a, b) => (a.dados.checkin || '').localeCompare(b.dados.checkin || ''));
}
function abaMapa() {
  const ps = paradas();
  tela.innerHTML = `<div class="cab"><h2>Mapa da viagem</h2></div><div id="mapa" role="application" aria-label="Mapa com a rota e os lugares da viagem"></div>
  <h3 style="margin-top:16px">📍 Paradas (${ps.length})</h3><div class="lista">${ps.map((h, k) => { const d = h.dados, n = d.checkin && d.checkout ? Math.round((new Date(d.checkout.slice(0, 10)) - new Date(d.checkin.slice(0, 10))) / 864e5) : null;
    return `<article class="cartao item parada"><div class="par"><span><span class="num">${k + 1}</span> <b>${esc(d.nome)}</b></span>${n ? `<span class="mut">${n} ${n === 1 ? 'noite' : 'noites'}</span>` : ''}</div><div class="kv"><span>${dataBR(d.checkin)} → ${dataBR(d.checkout)}</span><span>${esc(d.endereco || '')}</span></div>
    <div class="acoes"><button class="fantasma pq" data-foco="${k}">Ver no mapa</button><a class="botao fantasma pq" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.endereco || d.lat + ',' + d.lon)}">Como chegar (Google Maps)</a></div></article>`; }).join('') || '<div class="cartao vazio">Os hotéis com endereço aparecem aqui.</div>'}</div>
  <p class="dica">Os passeios, programações e lugares salvos (📌 com o emoji da categoria) também aparecem no mapa.${doTipo('lugar').some(l => !l.dados.lat && !l.dados.geo_tentou) ? ' Localizando os lugares salvos no mapa… (só na primeira vez)' : ''}</p>`;
  if (mapa) { mapa.remove(); mapa = null; }
  mapa = L.map('mapa'); L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
  const pts = [], marcas = [];
  // rota dourada entre os hotéis
  if (ps.length > 1) L.polyline(ps.map(h => [h.dados.lat, h.dados.lon]), { color: '#ffd84d', weight: 3, opacity: .85, dashArray: '6 8' }).addTo(mapa);
  ps.forEach((h, k) => {
    const d = h.dados, ic = L.divIcon({ html: `<div class="pino">${k + 1}</div>`, className: '', iconSize: [30, 30], iconAnchor: [15, 15] });
    const m = L.marker([d.lat, d.lon], { icon: ic, title: d.nome }).addTo(mapa).bindPopup(`<b>${k + 1}. ${esc(d.nome)}</b><br>${dataBR(d.checkin)} → ${dataBR(d.checkout)}<br>${esc(d.endereco || '')}<br><a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(d.endereco || d.lat + ',' + d.lon)}">Como chegar</a>`);
    marcas.push(m); pts.push([d.lat, d.lon]);
  });
  const cor = { passeio: '🎟️', evento: '📍', carro: '🚗' };
  itens.filter(i => i.tipo !== 'hospedagem' && i.dados.lat && i.dados.lon).forEach(i => {
    const nome = i.dados.nome || i.dados.titulo || i.dados.locadora || '';
    const ehLugar = i.tipo === 'lugar', em = ehLugar ? emojiLugar(i.dados) : (cor[i.tipo] || '📍');
    const mk = L.marker([i.dados.lat, i.dados.lon], { icon: L.divIcon({ html: `<div class="pino-lugar${ehLugar && i.dados.visitado ? ' ok' : ''}">${em}</div>`, className: '', iconSize: [26, 26], iconAnchor: [13, 24] }), title: nome }).addTo(mapa)
      .bindPopup(`<b>${esc(nome)}</b>${ehLugar && i.dados.notas ? `<br><i>“${esc(i.dados.notas)}”</i>` : ''}<br>${esc(ehLugar ? (i.dados.categoria || '') : (i.dados.endereco || ''))}<br>${ehLugar ? `<a target="_blank" rel="noopener" href="${esc(linkLugar(i))}">Abrir no Google Maps</a> · ` : ''}<a target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(i.dados.lat + ',' + i.dados.lon)}">Como chegar</a>`);
    if (focoLugar === i.id) setTimeout(() => { mapa.setView([i.dados.lat, i.dados.lon], 16); mk.openPopup(); focoLugar = null; }, 250);
    if (!ehLugar) pts.push([i.dados.lat, i.dados.lon]);
  });
  // foca na região principal (um hotel muito longe, como o de Bogotá, não esmaga o mapa)
  const med = a => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  const mLat = med(pts.map(p => p[0])), mLon = med(pts.map(p => p[1]));
  const perto = pts.filter(p => Math.abs(p[0] - mLat) < 12 && Math.abs(p[1] - mLon) < 15);
  const foco = perto.length ? perto : pts;
  if (foco.length) mapa.fitBounds(foco, { padding: [30, 30], maxZoom: 13 }); else { const a = doTipo('voo').map(v => AEROPORTOS[(v.dados.destino || '').toUpperCase()]).filter(Boolean)[0]; if (a) mapa.setView([a[3], a[4]], 11); else mapa.setView([-15, -50], 4); }
  tela.querySelectorAll('[data-foco]').forEach(b => b.onclick = () => { const m = marcas[+b.dataset.foco]; mapa.setView(m.getLatLng(), 14); m.openPopup(); $('mapa').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
  setTimeout(() => mapa.invalidateSize(), 200);
}

/* ---- Viagem: dados, pessoas, VIP ---- */
async function abaMais() {
  const { data: conv } = await sb.from('convites').select('email').eq('viagem_id', V.id);
  const { count } = await sb.from('membros').select('*', { count: 'exact', head: true }).eq('viagem_id', V.id);
  const vip = V.dados.vip || {}, aeros = [...new Set(doTipo('voo').flatMap(v => [(v.dados.origem || '').toUpperCase(), (v.dados.destino || '').toUpperCase()]).filter(Boolean))];
  tela.innerHTML = `<div class="cab"><h2>Viagem</h2><button class="fantasma" id="edV">Editar dados</button></div>
  <div class="cartao"><div class="kv"><span>Destino <b>${esc(V.destino || '—')}</b></span><span>Datas <b>${dataBR(V.inicio)} a ${dataBR(V.fim)}</b></span><span>Orçamento <b>${V.dados.orcamento ? fmt(V.dados.orcamento) : '—'}</b></span><span>Dólar <b>R$ ${cot().toFixed(2)}</b></span><span>Milheiro <b>R$ ${milheiro()}</b></span></div></div>
  <div class="cartao" style="margin-top:12px"><h3>🏙️ Foto da capa</h3><p class="dica" style="margin-top:0">A foto do lugar que aparece no cartão da viagem, na tela inicial.</p>
    <div class="acoes"><label class="botao fantasma pq" for="capaArq" style="margin:0;color:var(--ink)">📷 Escolher foto da capa</label></div>
    <input type="file" id="capaArq" accept="image/*" hidden><p class="dica" id="capaMsg">${V.dados.capa && V.dados.capa.autor ? `Foto: <a target="_blank" rel="noopener" href="${esc(V.dados.capa.link)}">${esc(V.dados.capa.autor)}</a> / Unsplash` : ''}</p></div>
  <div class="cartao" style="margin-top:12px"><h3>🖼️ Foto de fundo</h3><p class="dica" style="margin-top:0">Fica bem suave atrás do app. Use uma foto de vocês ou do destino.</p>
    <div class="acoes"><label class="botao fantasma pq" for="fotoArq" style="margin:0;color:var(--ink)">📷 Escolher foto</label>${V.dados.foto ? '<button class="fantasma pq" id="fotoTira">Voltar à foto padrão</button>' : ''}</div>
    <input type="file" id="fotoArq" accept="image/*" hidden><p class="dica" id="fotoMsg">${V.dados.foto && V.dados.foto.autor ? `Foto: <a target="_blank" rel="noopener" href="${esc(V.dados.foto.link)}">${esc(V.dados.foto.autor)}</a> / Unsplash` : ''}</p></div>
  <div class="cartao" style="margin-top:12px"><h3>👫 Quem vai</h3><p class="mut" style="margin:0 0 8px">${count || 1} pessoa(s) nesta viagem.</p>
    <form id="convForm" class="linha"><input id="convEmail" type="email" placeholder="E-mail da tua namorada" aria-label="E-mail para convidar" required style="flex:3 1 200px"><button style="flex:1 1 100px">Convidar</button></form>
    ${(conv || []).length ? `<p class="dica">Convite pendente: ${conv.map(c => esc(c.email)).join(', ')}. Quando ela criar a conta com esse e-mail, a viagem aparece pra ela.</p>` : ''}</div>
  <div class="cartao" style="margin-top:12px"><h3>🛋️ Salas VIP</h3><p class="dica" style="margin-top:0">Anote as salas VIP que vocês podem usar em cada aeroporto (cartão de crédito, LoungeKey, Priority Pass…). Aparece nas conexões.</p>
    ${aeros.length ? aeros.map(c => `<label for="vip-${c}">${c}${AEROPORTOS[c] ? ' · ' + esc(AEROPORTOS[c][1]) : ''}</label><textarea id="vip-${c}" data-vip="${c}" rows="4" placeholder="Ex.: Sala VIP W Premium (Terminal 3) · Priority Pass">${esc(vip[c] || '')}</textarea>`).join('') + '<div class="acoes"><button class="pq" id="salvaVip">Salvar salas VIP</button></div>' : '<p class="mut">Adicione os voos primeiro.</p>'}</div>`;
  $('edV').onclick = () => formViagem(V);
  $('capaArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('capaMsg').textContent = 'Enviando…';
    const caminho = `${V.id}/capa-${crypto.randomUUID()}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
    const { error } = await sb.storage.from('docs').upload(caminho, f, { contentType: f.type });
    if (error) { $('capaMsg').textContent = 'Não enviou: ' + error.message; return; }
    V.dados = { ...V.dados, capa: { caminho } }; await sb.from('viagens').update({ dados: V.dados }).eq('id', V.id); abaMais(); };
  $('fotoArq').onchange = async e => { const f = e.target.files[0]; if (!f) return; $('fotoMsg').textContent = 'Enviando…';
    const caminho = `${V.id}/fundo-${crypto.randomUUID()}.${(f.type.split('/')[1] || 'jpg').replace('jpeg', 'jpg')}`;
    const { error } = await sb.storage.from('docs').upload(caminho, f, { contentType: f.type });
    if (error) { $('fotoMsg').textContent = 'Não enviou: ' + error.message; return; }
    V.dados = { ...V.dados, foto: { caminho } }; await sb.from('viagens').update({ dados: V.dados }).eq('id', V.id); fundo(V.dados.foto); abaMais(); };
  const ft = $('fotoTira'); if (ft) ft.onclick = async () => { const d = { ...V.dados }; delete d.foto; V.dados = d; await sb.from('viagens').update({ dados: d }).eq('id', V.id); fundo(null); abaMais(); };
  $('convForm').onsubmit = async e => { e.preventDefault(); const em = $('convEmail').value.trim().toLowerCase(); const { error } = await sb.from('convites').insert({ viagem_id: V.id, email: em }); if (error && !/duplicate/i.test(error.message)) alert(error.message); abaMais(); };
  const sv = $('salvaVip'); if (sv) sv.onclick = async () => { const novo = { ...vip }; tela.querySelectorAll('[data-vip]').forEach(i => { if (i.value.trim()) novo[i.dataset.vip] = i.value.trim(); else delete novo[i.dataset.vip]; }); V.dados = { ...V.dados, vip: novo }; await sb.from('viagens').update({ dados: V.dados }).eq('id', V.id); sv.textContent = 'Salvo ✓'; };
}

/* ---------- formulários ---------- */
const TITULOS = { lugar: 'lugar salvo', rota: 'rota de carro', cambio: 'compra de dólar', voo: 'voo', hospedagem: 'hospedagem', passeio: 'passeio', evento: 'programação', gasto: 'gasto', carro: 'aluguel de carro' };
function campoHTML([k, rot, tp, extra], d) {
  const v = d[k] ?? '', id = 'c_' + k;
  if (tp === 'textarea') return `<label for="${id}">${rot}</label><textarea id="${id}">${esc(v)}</textarea>`;
  if (tp === 'check') return `<label class="check"><input id="${id}" type="checkbox"${v ? ' checked' : ''}> ${rot}</label>`;
  if (tp === 'select') return `<label for="${id}">${rot}</label><select id="${id}">${extra.map(o => `<option${o === v ? ' selected' : ''}>${o}</option>`).join('')}</select>`;
  if (tp === 'valor') { const padrao = d.moeda || (/EUA|USA|Estados Unidos|Nova York|New York|Miami|Orlando/i.test(V.destino || '') ? 'USD' : 'BRL');
    return `<label for="${id}">${rot}</label><div class="duas"><input id="${id}" type="number" step="0.01" inputmode="decimal" value="${esc(v)}"><select id="c_moeda" aria-label="Moeda">${['BRL', 'USD', 'EUR'].map(m => `<option${m === padrao ? ' selected' : ''}>${m}</option>`).join('')}</select></div>`; }
  if (tp === 'iata') return `<label for="${id}">${rot}</label><input id="${id}" maxlength="3" autocapitalize="characters" style="text-transform:uppercase" value="${esc(v)}" placeholder="${esc(extra || '')}" list="lista-iata">`;
  return `<label for="${id}">${rot}</label><input id="${id}" type="${tp}" value="${esc(v)}" placeholder="${esc(extra || '')}">`;
}
function formItem(tipo, it, dia) {
  const d = it ? { ...it.dados } : (dia ? { data: dia } : {});
  abrirModal(`<h2>${it ? 'Editar' : 'Novo'} ${TITULOS[tipo]}</h2>${CAMPOS[tipo].map(c => campoHTML(c, d)).join('')}
    <datalist id="lista-iata">${Object.entries(AEROPORTOS).map(([c, a]) => `<option value="${c}">${a[0]} · ${a[1]}</option>`).join('')}</datalist>
    <div class="rodape"><button type="button" class="fantasma" value="x">Cancelar</button><button type="submit" value="ok">Salvar</button></div>`, async () => {
    const novo = {};
    CAMPOS[tipo].forEach(([k, , tp]) => { const el = $('c_' + k); if (!el) return; novo[k] = tp === 'check' ? el.checked : (tp === 'valor' || tp === 'number') ? (el.value ? Number(el.value) : null) : tp === 'iata' ? el.value.trim().toUpperCase() : el.value.trim(); });
    if ($('c_moeda')) novo.moeda = $('c_moeda').value;
    if (tipo === 'gasto' && !novo.situacao) novo.situacao = 'Pago';
    await salvarItem(tipo, { ...(it ? it.dados : {}), ...novo }, it && it.id);
  });
}
function abrirModal(html, aoSalvar) {
  const m = $('modal'), f = $('mForm'); f.innerHTML = html; m.showModal();
  f.querySelectorAll('button[value="x"]').forEach(b => b.onclick = () => m.close());
  f.onsubmit = async e => { e.preventDefault(); const b = f.querySelector('button[type=submit]'); b.disabled = true; const r = await aoSalvar(); b.disabled = false; if (r !== false) m.close(); };
}

/* ---------- online/offline ---------- */
const net = () => { $('online').hidden = navigator.onLine; };
addEventListener('online', net); addEventListener('offline', net); net();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
iniciar();
