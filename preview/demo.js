// Modo demonstração do preview: imita o banco com dados de exemplo (nada é salvo).
(function(){
const V='nyc-2027';
const db={viagens:[{id:V,nome:'Nova York',destino:'Nova York, EUA',inicio:'2027-02-10',fim:'2027-02-17',dados:{emoji:'🗽',orcamento:30000,cotacao:5.6,foto_casal:{url:'fundo-casal.jpg'},foto:{url:'fundo-casal.jpg'}}}],membros:[],convites:[],
itens:[
 {id:'a1',tipo:'voo',viagem_id:V,dados:{companhia:'LATAM',numero:'LA3330',origem:'POA',destino:'GRU',partida:'2027-02-10T14:00',chegada:'2027-02-10T15:40',valor:600,moeda:'BRL'}},
 {id:'a2',tipo:'voo',viagem_id:V,dados:{companhia:'LATAM',numero:'LA8180',origem:'GRU',destino:'JFK',partida:'2027-02-10T22:35',chegada:'2027-02-11T06:50',terminal:'3',assento:'23A e 23B',localizador:'EXEMPLO',valor:4800,moeda:'BRL'}},
 {id:'a3',tipo:'hospedagem',viagem_id:V,dados:{nome:'Hotel de exemplo em Times Square',endereco:'Times Square, New York',checkin:'2027-02-11T15:00',checkout:'2027-02-17T11:00',valor:1900,moeda:'USD',lat:40.758,lon:-73.985}},
 {id:'a4',tipo:'passeio',viagem_id:V,dados:{nome:'Top of the Rock',data:'2027-02-12',hora:'17:30',reservado:true,valor:80,moeda:'USD',endereco:'30 Rockefeller Plaza',lat:40.759,lon:-73.979}},
 {id:'a5',tipo:'evento',viagem_id:V,dados:{titulo:'Almoço no Chelsea Market',data:'2027-02-12',hora:'12:30',valor:60,moeda:'USD',endereco:'75 9th Ave, New York',lat:40.742,lon:-74.006}},
 {id:'a6',tipo:'gasto',viagem_id:V,dados:{descricao:'Uber do aeroporto',valor:75,moeda:'USD',data:'2027-02-11',categoria:'Transporte',pagou:'Thiago',situacao:'Pago'}}]};
let n=0;
function q(tab){const st={op:'select',f:{}};const b={
 select(){return b},order(){return b},eq(k,v){st.f[k]=v;return b},single(){st.single=1;return b},
 insert(o){st.op='insert';st.o=o;return b},update(o){st.op='update';st.o=o;return b},delete(){st.op='delete';return b},upsert(o){st.op='insert';st.o=o;return b},
 then(res,rej){try{const L=db[tab]||[];let out=L;
  if(st.op==='insert'){const o={id:'n'+(++n),dados:{},...st.o};L.push(o);out=[o]}
  else if(st.op==='update'){L.filter(x=>Object.entries(st.f).every(([k,v])=>x[k]===v)).forEach(x=>Object.assign(x,st.o));out=L.filter(x=>Object.entries(st.f).every(([k,v])=>x[k]===v))}
  else if(st.op==='delete'){for(let i=L.length-1;i>=0;i--)if(Object.entries(st.f).every(([k,v])=>L[i][k]===v))L.splice(i,1);out=[]}
  else out=L.filter(x=>Object.entries(st.f).every(([k,v])=>x[k]===v));
  res({data:st.single?out[0]:JSON.parse(JSON.stringify(out)),error:null,count:2})}catch(e){rej&&rej(e)}}};return b}
window.supabase={createClient(){return{auth:{getSession:async()=>({data:{session:{user:{id:'demo',email:'demo'}}}}),onAuthStateChange(){},signOut:async()=>{},signUp:async()=>({}),signInWithPassword:async()=>({})},
 rpc:async()=>({data:0}),from:q,channel(){return{on(){return this},subscribe(){return this}}},removeChannel(){},
 storage:{from(){return{createSignedUrl:async()=>({data:null}),upload:async()=>({error:{message:'No preview não dá para enviar arquivos'}}),remove:async()=>({})}}}}}};
})();
