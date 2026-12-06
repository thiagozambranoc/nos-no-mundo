// Modo demonstração do preview: imita o banco com dados de exemplo (nada é salvo).
(function(){
const db=window.__DADOS__||{viagens:[],membros:[],convites:[],itens:[]};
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
 storage:{from(){return{createSignedUrl:async()=>({data:null}),createSignedUrls:async()=>({data:[]}),upload:async()=>({error:{message:'No preview não dá para enviar arquivos'}}),remove:async()=>({})}}}}}};
})();
