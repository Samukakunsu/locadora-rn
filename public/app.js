const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const brand='<div class="brand"><img src="marca/logo-padrao.svg" alt="RN"><div>Locadora de Carros RN<small>GESTÃO DE FROTA</small></div></div>'
const names=['Painel','Veículos','Clientes','Locações','Receitas','Despesas','Relatórios']
const tables=['','veiculos','clientes','locacoes','receitas','despesas']
const months='Jan Fev Mar Abr Mai Jun Jul Ago Set Out Nov Dez'.split(' ')
const today=()=>new Date().toLocaleDateString('sv-SE')
let page=0,db=[],year=+today().slice(0,4),month='',car='',session
const esc=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})
const date=d=>d?d.split('-').reverse().join('/'):'Em aberto'
const btn=(label,action,cls='')=>'<button type="button" class="'+cls+'" onclick="'+action+'">'+label+'</button>'
const option=(id,label,v)=>'<option value="'+esc(id)+'" '+(String(id)===String(v)?'selected':'')+'>'+esc(label)+'</option>'
const by=(p,id)=>db[p].find(x=>x.id==id)
const vehicle=x=>x.modelo+' · '+x.placa
const veh=id=>esc(vehicle(by(1,id)))
const client=id=>esc(by(2,id).nome)
const active=x=>x.data_inicio<=today()&&(!x.data_fim||x.data_fim>today())
const fleetStatus=v=>!v.ativo?'Inativo':db[3].some(l=>l.veiculo_id===v.id&&active(l))?'Alugado':'Disponível'
async function request(path,body,method=body?'POST':'GET',token=session?.access_token,retry=true){
 const res=await fetch(config.url+path,{method,headers:{apikey:config.key,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(method==='PATCH'||method==='DELETE'?{Prefer:'return=representation'}:{})},body:body?JSON.stringify(body):undefined})
 const raw=await res.text(),data=raw?JSON.parse(raw):null
 if(!res.ok){
 if(retry&&res.status===401&&token===session?.access_token&&session&&path.startsWith('/rest')&&session.refresh_token){
 const next=await request('/auth/v1/token?grant_type=refresh_token',{refresh_token:session.refresh_token},'POST',null)
 if(session?.access_token!==token)throw Error("Sessão encerrada.");session=next;return request(path,body,method,next.access_token,false)
 }
 throw Error(({23505:'Placa já cadastrada.',23503:'Confira os vínculos com outros registros.',23514:'Confira as datas, quilômetros e valores.', '23P01':'Já existe locação nesse período.',invalid_credentials:'E-mail ou senha incorretos.'})[data?.code]||data?.message||'Falha ao acessar o Supabase.')
 }
 if(['PATCH','DELETE'].includes(method)&&!data?.length)throw Error('Registro indisponível. Atualize os dados.')
 return data
}
function login(){
 session=null;db=[];modal.close()
 main.innerHTML='<article class="login">'+branding()+'<h1>Acessar sistema</h1><form><label>E-mail<input type="email" autocomplete="username" required></label><label>Senha<input type="password" autocomplete="current-password" required></label><button class="primary">Entrar</button><output></output></form></article>'
 if(!window.config){$('output').textContent='Configure as duas variáveis na Vercel e faça o deploy.';$('button').disabled=true;return}
 $('form').onsubmit=async e=>{
 e.preventDefault();const f=e.target;f[2].disabled=true
 try{
 session=await request('/auth/v1/token?grant_type=password',{email:f[0].value.trim(),password:f[1].value},'POST',null)
 if(!(await request('/rest/v1/rn_acesso?select=usuario')).length)throw Error('Usuário sem permissão. Confira rn_acesso.')
 await loadData()
 }catch(err){session=null;f.querySelector('output').textContent=err.message;f[2].disabled=false}
 }
}
function logout(){request('/auth/v1/logout?scope=local',null,'POST').catch(()=>{});page=0;car=month=rentalYear=modelYear='';login()}
async function loadData(){
 const next=[null],uid=session.user.id
 for(const table of tables.slice(1)){
 const rows=[]
 while(true){
 const chunk=await request('/rest/v1/rn_'+table+'?select=*&order=id.desc&limit=500&offset='+rows.length)
 if(!chunk.length)break
 rows.push(...chunk)
 
 }
 next.push(rows)
 }
 if(session?.user.id!==uid)return
 db=next;if(!by(1,car))car='';render()
}
function grid(head,rows){
 return '<div class="box"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<p style="padding:0 18px">Nenhum registro encontrado.</p>')+'</div>'
}
const sum=rows=>rows.reduce((a,x)=>a+Math.round(x.valor*100),0)/100
const period=(p,m=month,v=car)=>db[p].filter(x=>+x.data.slice(0,4)===year&&(!m||+x.data.slice(5,7)==m)&&(!v||x.veiculo_id==v))
function summary(m,v){
 const a=sum(period(4,m,v)),b=sum(period(5,m,v))
 return [a,b,a-b]
}
function dashboard(){
 const totals=summary(month,car),fleet=db[1].filter(v=>!car||v.id==car)
 const monthly=months.map((_,i)=>summary(i+1,car))
 const peak=Math.max(1,...monthly.flat().map(Math.abs))
 let html='<div class="cards">'+['Receitas','Despesas','Saldo','Veículos alugados'].map((label,i)=>'<article class="'+(i===2?'dark':'')+'"><small>'+label+(i===3?' hoje':'')+'</small><strong class="'+['green','red','',''][i]+'">'+(i===3?fleet.filter(v=>fleetStatus(v)==='Alugado').length+' / '+fleet.length:money(totals[i]))+'</strong></article>').join('')+'</div>'
 const alerts=fleet.filter(v=>v.ativo&&v.km_ultima_troca_oleo!=null).map(v=>[v,v.km_ultima_troca_oleo+v.intervalo_troca_oleo-v.km_atual]).filter(a=>a[1]<=1000)
 if(!page)html+='<div class="split"><article><h2>Fluxo de caixa · '+year+'</h2><small>■ Receitas &nbsp; <span class="red">■ Despesas</span> · valores absolutos</small><div class="plot">'+monthly.map((r,i)=>'<div>'+r.slice(0,2).map(x=>'<i title="'+money(x)+'" style="height:'+Math.abs(x)*100/peak+'%"></i>').join('')+'<small>'+months[i]+'</small></div>').join('')+'</div></article><article><h2>Troca de óleo</h2>'+ (alerts.map(([v,k])=>'<p>'+esc(vehicle(v))+'<br><b class="red">'+(k>0?'Faltam '+k+' km':'Troca pendente')+'</b></p>').join('')||'<p>Sem alertas nos próximos 1.000 km.</p>')+'<small>'+fleet.filter(v=>v.km_ultima_troca_oleo==null).length+' sem registro da última troca</small></article></div>'
 const cols=['Receitas','Despesas','Saldo']
 html+='<div class="row"><h2>Resultado por veículo</h2></div>'+grid(['Veículo',...cols],fleet.map(v=>[esc(vehicle(v)),...summary(month,v.id).map(money)]))
 if(page===6)html+='<div class="row"><h2>Resumo anual · '+year+'</h2></div>'+grid(['Mês',...cols],monthly.map((r,i)=>[months[i],...r.map(money)]))
 return html
}
const quickYears=[2026,2027,2028,2029,2030]
let rentalYear='',modelYear=''
function withYear(date,y,m=+date.slice(5,7)){
 const day=Math.min(+date.slice(8),new Date(Date.UTC(+y,m,0)).getUTCDate())
 return [y,String(m).padStart(2,'0'),String(day).padStart(2,'0')].join('-')
}
function yearBar(){
 if(page===2)return ''
 const filter=page===3?'rentalYear':page===1?'modelYear':'year'
 const selected=page===3?rentalYear:page===1?modelYear:year
 const label=page===3?'Locações no ano':page===1?'Ano do veículo':'Ano'
 const choices=page===1?db[1].map(v=>v.ano):page===3?db[3].flatMap(x=>[x.data_inicio,x.data_fim].filter(Boolean).map(d=>+d.slice(0,4))):db[4].concat(db[5]).map(x=>+x.data.slice(0,4))
 const other=[...new Set([...choices,selected,+today().slice(0,4)].map(Number).filter(n=>n&&!quickYears.includes(n)))].sort((a,b)=>b-a)
 const years=[...quickYears,...other]
 if(page===1||page===3)years.unshift(0)
 const buttons=years.map(y=>'<button type="button" aria-pressed="'+(Number(selected)===y)+'" onclick="'+filter+'='+y+';render()">'+(y||'Todos')+'</button>').join('')
 return `<style>
 .year-picker{position:relative;min-width:142px}
 .year-picker summary{display:flex;align-items:center;justify-content:space-between;gap:30px;cursor:pointer;background:white;border:1px solid var(--line);border-radius:7px;padding:10px 14px;font-weight:600}
 .year-picker summary::-webkit-details-marker{display:none}
 .year-picker summary:after{content:"▾";color:var(--accent)}
 .year-picker[open] summary{border-color:var(--accent)}
 .year-options{position:absolute;top:calc(100% + 4px);left:0;z-index:20;width:100%;max-height:290px;overflow:auto;background:white;box-shadow:0 8px 22px #0002;border:1px solid var(--line);padding:4px;border-radius:9px}
 .year-options button{display:block;text-align:left;width:100%;border:0;padding:9px 12px}
 .year-options button:hover,.year-options button:focus-visible{background:#f2f0eb}
 .year-options button[aria-pressed=true]{background:var(--accent);color:white}
 .year-options button[aria-pressed=true]:after{content:"✓";float:right}
 @media print{.year-options{display:none}}
 </style><div class="row"><b>${label}</b><details class="year-picker"><summary aria-label="${label}: ${selected||'Todos'}">${selected||'Todos'}</summary><div class="year-options">${buttons}</div></details></div>`
}
function closeYears(event){
 const menu=document.querySelector('.year-picker[open]')
 if(menu&&(event.key==='Escape'||!menu.contains(event.target))){
  menu.open=false
  if(event.key==='Escape')menu.querySelector('summary').focus()
 }
}
document.addEventListener('click',closeYears)
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeYears(e)})
function records(){
 if(page===1&&modelYear)return db[1].filter(v=>v.ano==modelYear)
 if(page===3&&rentalYear)return db[3].filter(x=>+x.data_inicio.slice(0,4)<=rentalYear&&(!x.data_fim||+x.data_fim.slice(0,4)>=rentalYear))
 return page>=4?period(page):db[page]
}
function dateControl(k,l,attr,value){
 const years=Array.from({length:111},(_,i)=>1990+i)
 const y=value?.slice(0,4)
 return '<div><label>'+l.replaceAll('_',' ')+'<input type="date" style="min-width:0" '+attr+' value="'+esc(value)+'" oninput="this.closest(&quot;div&quot;).querySelector(&quot;select&quot;).value=this.value.slice(0,4)"></label>'+
 '<label>Ano · '+l.replaceAll('_',' ')+'<select onchange="changeDateYear(this)">'+option('','Sem data',y)+quickYears.map(n=>option(n,n,y)).join('')+'<optgroup label="Outros anos">'+years.filter(n=>!quickYears.includes(n)).map(n=>option(n,n,y)).join('')+'</optgroup></select></label></div>'
}
function changeDateYear(select){
 const input=select.closest('div').querySelector('input')
 const start=select.form.elements.data_inicio?.value
 input.value=select.value?withYear(input.value||start||today(),select.value):''
}
function list(){
 const heads=[null,['Veículo','Ano','KM atual','Última troca','Situação'],['Nome','Telefone','CPF','CNH'],['Veículo','Cliente','Início','Fim','Mensal','Caução','KM rodados'],['Data','Veículo','Tipo','Valor','Descrição'],['Data','Veículo','Categoria','Valor','Descrição']]
 const rows=records().map(x=>{
 let r
 if(page===1)r=[esc(vehicle(x)),x.ano,x.km_atual,x.km_ultima_troca_oleo??'—',fleetStatus(x)]
 if(page===2)r=[x.nome,x.telefone,x.cpf,x.cnh].map(esc)
 if(page===3)r=[veh(x.veiculo_id),client(x.cliente_id),date(x.data_inicio),date(x.data_fim),money(x.valor_mensal),money(x.caucao)+(x.caucao_devolvida?' · devolvida':''),x.km_fim!=null&&x.km_inicio!=null?x.km_fim-x.km_inicio:'—']
 if(page>=4)r=[date(x.data),veh(x.veiculo_id),esc(x.tipo||x.categoria),money(x.valor),esc(x.descricao)]
 return [...r,btn('Editar','edit('+x.id+')')+(page===3&&!x.data_fim?btn('Encerrar','edit('+x.id+',true)'):'')+btn('Excluir','removeRow('+x.id+')','red')]
 })
 return grid([...heads[page],'Ações'],rows)
}
function render(){
 const financial=!page||page>=4
 main.innerHTML='<header>'+branding()+'<nav>'+names.map((n,i)=>btn(n,'page='+i+';render()',i===page?'active':'')).join('')+'</nav>'+'<div style="display:flex">'+btn('Configurações','preferences()')+btn('Sair','logout()')+'</div>'+'</header><section><div class="row"><h1>'+names[page]+'</h1>'+btn('Atualizar','refresh()')+(page&&page<6?btn('+ '+singular[page],'edit()','primary'):btn('Imprimir','print()'))+'</div>'+yearBar()+'<div class="row">'+(financial?'<select aria-label="Mês" onchange="month=this.value;render()">'+option('','Ano inteiro',month)+months.map((m,i)=>option(i+1,m,month)).join('')+'</select><select aria-label="Veículo" onchange="car=this.value;render()">'+option('','Toda a frota',car)+db[1].map(v=>option(v.id,vehicle(v),car)).join('')+'</select>':'')+(page&&page<6?'<input type="search" placeholder="Pesquisar…" oninput="searchRows(this.value)">':'')+btn('Exportar CSV','csv()')+'</div>'+(!page||page===6?dashboard():list())+'</section>'
}
function searchRows(q){document.querySelectorAll('tbody tr').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q.toLowerCase()))}
function csv(){
 const rows=[...document.querySelectorAll('tr:not([hidden])')].map(r=>[...r.cells].filter(c=>!c.querySelector('button')&&c.textContent!=='Ações').map(c=>'"'+c.innerText.replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';'))
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv'}));a.download=names[page]+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}

const singular=['','Veículo','Cliente','Locação','Receita','Despesa']
const fields=[null,
'modelo:Modelo:* placa:Placa:* ano:Ano:n cor:Cor km_atual:KM_atual:n* km_ultima_troca_oleo:KM_da_última_troca:n intervalo_troca_oleo:Intervalo_em_km:n* ativo:Ativo:s* observacoes:Observações',
'nome:Nome:* telefone:Telefone cpf:CPF cnh:CNH observacoes:Observações',
'veiculo_id:Veículo:s* cliente_id:Cliente:s* data_inicio:Início:d* data_fim:Fim:d km_inicio:KM_inicial:n km_fim:KM_final:n valor_mensal:Mensal_(R$):m* caucao:Caução_(R$):m* caucao_devolvida:Caução_devolvida:s* observacoes:Observações',
'veiculo_id:Veículo:s* locacao_id:Locação:s data:Data:d* tipo:Tipo:s* valor:Valor_(R$):m* descricao:Descrição',
'veiculo_id:Veículo:s* data:Data:d* categoria:Categoria:s* valor:Valor_(R$):m* km:KM_do_veículo:n descricao:Descrição']
function edit(id,end=false){
 if(page>=3&&!db[1].length)return alert('Cadastre um veículo primeiro.')
 if(page===3&&!db[2].length)return alert('Cadastre um cliente primeiro.')
 const x=id?{...by(page,id)}:{ativo:1,km_atual:0,intervalo_troca_oleo:10000,caucao:0,caucao_devolvida:0,valor_mensal:0,data:today(),data_inicio:today(),veiculo_id:page>=4?car:''}
 if(!id&&page>=4)x.data=withYear(today(),year,+month||+today().slice(5,7))
 if(!id&&page===3&&rentalYear)x.data_inicio=withYear(today(),rentalYear)
 if(!id&&page===1&&modelYear)x.ano=modelYear
 if(end)x.data_fim=x.data_inicio>today()?x.data_inicio:today()
 const choices={ativo:[[1,'Sim'],[0,'Não']],caucao_devolvida:[[0,'Não'],[1,'Sim']],veiculo_id:db[1].filter(v=>page!==3||v.ativo||v.id===x.veiculo_id).map(v=>[v.id,vehicle(v)]),cliente_id:db[2].map(c=>[c.id,c.nome]),locacao_id:[],tipo:['Aluguel','Outros'].map(t=>[t,t]),categoria:['Troca de óleo','Manutenção','Seguro','IPVA','Multa','ATPVE','Outros'].map(t=>[t,t])}
 const specs=fields[page].split(' ').map(s=>s.split(':'))
 modal.innerHTML='<form><div class="row"><h2>'+(end?'Encerrar':id?'Editar':'Cadastrar')+' '+singular[page].toLowerCase()+'</h2>'+btn('Cancelar','modal.close()')+'</div><div class="fields">'+specs.map(([k,l,t=''])=>{
 const attr=' name="'+k+'" '+(t.includes('*')||end&&k==='data_fim'?'required':'')
 if(t[0]==='d')return dateControl(k,l,attr,x[k])
 if(k==='ano')return '<label>Ano do veículo<select'+attr+'>'+option('','Selecione',x[k])+quickYears.map(n=>option(n,n,x[k])).join('')+'<optgroup label="Outros anos">'+Array.from({length:151},(_,i)=>2100-i).filter(n=>!quickYears.includes(n)).map(n=>option(n,n,x[k])).join('')+'</optgroup></select></label>'
 const input=choices[k]?'<select'+attr+'>'+((k.endsWith('_id'))?option('','Selecione',x[k]):'')+choices[k].map(([a,b])=>option(a,b,x[k])).join('')+'</select>':'<input'+attr+' value="'+esc(x[k])+'" type="'+({n:'number',m:'number',d:'date'}[t[0]]||'text')+'" '+(t[0]==='m'?'step="0.01"':t[0]==='n'?'min="0"':'')+'>'
 return '<label>'+l.replaceAll('_',' ')+input+'</label>'
 }).join('')+'</div><button class="primary">Salvar</button><output></output></form>'
 const f=modal.querySelector('form'),el=f.elements
 if(page===4){
 const contracts=()=>el.locacao_id.innerHTML=option('','Sem vínculo','')+db[3].filter(l=>l.veiculo_id==el.veiculo_id.value).map(l=>option(l.id,by(2,l.cliente_id).nome+' · '+date(l.data_inicio),x.locacao_id)).join('')
 el.veiculo_id.onchange=contracts;contracts()
 }
 if(page===3&&!id)el.veiculo_id.onchange=()=>el.km_inicio.value=by(1,el.veiculo_id.value)?.km_atual??''
 f.onsubmit=async e=>{
 e.preventDefault()
 const data={},out=f.querySelector('output'),save=f.querySelector('.primary')
 for(const [k,l,t=''] of specs){
 const v=el[k].value.trim()
 if(t.includes('*')&&!v){out.textContent='Preencha '+l.replaceAll('_',' ');return}
 data[k]=!v?null:k==='ano'||el[k].type==='number'||k.endsWith('_id')||['ativo','caucao_devolvida'].includes(k)?Number(v):v
 }
 if(page===1)data.placa=data.placa.toUpperCase().replace(/[ -]/g,'')
 if(page===3&&((data.data_fim&&data.data_fim<data.data_inicio)||(data.km_fim!=null&&data.km_fim<data.km_inicio))){out.textContent='Confira a data e o KM final.';return}
 save.disabled=true;f.querySelector('button').disabled=true;modal.oncancel=e=>e.preventDefault()
 try{
 await request('/rest/v1/rn_'+tables[page]+(id?'?id=eq.'+id:''),data,id?'PATCH':'POST')
 if(page>=4){year=+data.data.slice(0,4);month='';car=''}
 modal.close();await refresh()
 }catch(err){out.textContent=err.message}
 finally{modal.oncancel=null;save.disabled=false;f.querySelector('button').disabled=false}
 }
 modal.showModal()
}
async function removeRow(id){
 if(!confirm('Excluir este registro? Esta ação é permanente.'))return
 try{await request('/rest/v1/rn_'+tables[page]+'?id=eq.'+id,null,'DELETE');await refresh()}catch(err){alert(err.message)}
}
async function refresh(){try{await loadData()}catch(err){alert('Não foi possível atualizar. '+err.message)}}
const logoKey='rn.logo.'+window.config?.url
const standardLogo='marca/logo-padrao.svg'
const validLogo=s=>typeof s==='string'&&s.length<=180000&&/^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(s)
let logo=standardLogo,shared=false
try{const cached=localStorage.getItem(logoKey);if(validLogo(cached))logo=cached}catch{}
function branding(){
 return brand.replace('marca/logo-padrao.svg',logo).replace('<img ','<img style="width:auto;max-width:108px;height:48px;object-fit:contain" ')
}
const logoSQL=`begin;
create table public.rn_marca (
 id integer primary key check (id=1),
 logo text check (length(logo)<=180000)
);
alter table public.rn_marca enable row level security;
revoke all on public.rn_marca from public,anon,authenticated;
grant select (id,logo) on public.rn_marca to anon,authenticated;
grant update (logo) on public.rn_marca to authenticated;
create policy ver_logo on public.rn_marca for select to anon,authenticated using (true);
create policy editar_logo on public.rn_marca for update to authenticated
 using (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())))
 with check (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())));
insert into public.rn_marca(id) values(1);
commit;`
const logoPath='/rest/v1/rn_marca?id=eq.1&select=logo'
function displayLogo(value){
 logo=validLogo(value)?value:standardLogo
 document.querySelectorAll('.brand img').forEach(img=>img.src=logo)
}
async function fetchLogo(){
 if(!window.config)return
 try{
  const rows=await request(logoPath,null,'GET',null)
  if(rows?.length===1){shared=true;displayLogo(rows[0].logo)}
 }catch{/* A tabela compartilhada é opcional. */}
}
async function convertLogo(file){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5242880)throw Error('Escolha PNG, JPEG ou WebP de até 5 MB.')
 const img=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas')
  for(const w of [480,320,200]){
   const scale=Math.min(1,w/img.width,w/2/img.height)
   canvas.width=Math.max(1,Math.round(img.width*scale))
   canvas.height=Math.max(1,Math.round(img.height*scale))
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/webp',0.9)
   if(validLogo(data))return data
  }
  throw Error('Escolha uma imagem menor.')
 }finally{img.close()}
}
function preferences(){
 modal.innerHTML=`<div class="row"><h2>Configurações</h2>${btn('Fechar','modal.close()')}</div>
 <h3>Logo da locadora</h3>
 <div class="row"><img id="preview" alt="Prévia da logo" style="object-fit:contain;background:#14171c;border-radius:8px;padding:6px" width="128" height="72" src="${logo}">
 <small>PNG, JPEG ou WebP até 5 MB<br>${shared?'Visível no login público e no painel da equipe.':'Salva apenas neste navegador.'}</small></div>
 <label>Escolher imagem<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <button id="saveLogo" class="primary" disabled>Salvar logo</button> <button id="resetLogo">Restaurar padrão</button>
 <output id="logoMsg" role="status"></output>
 ${shared?'':'<details><summary>Compartilhar a logo entre dispositivos</summary><p>Execute este SQL uma vez no Supabase e recarregue a página. Depois, envie a imagem novamente. A logo ficará pública no login e os usuários autorizados poderão alterá-la.</p><textarea readonly rows="5" style="width:100%" onclick="this.select()">'+esc(logoSQL)+'</textarea></details>'}
 <hr style="border:0;border-top:1px solid #ddd;margin:24px 0">
 <form><h2>Alterar minha senha</h2><p>${esc(session.user.email)}</p>
 <label>Senha atual<input type="password" autocomplete="current-password" required></label>
 <label>Nova senha (mínimo de 8 caracteres)<input type="password" autocomplete="new-password" minlength="8" required></label>
 <label>Confirme a nova senha<input type="password" autocomplete="new-password" required></label>
 <button class="primary">Alterar senha</button><output role="status"></output></form>`
 const form=modal.querySelector('form'),file=modal.querySelector('[type=file]'),save=$('#saveLogo'),reset=$('#resetLogo'),preview=$('#preview'),msg=$('#logoMsg')
 let pending=null,busy=false
 function lock(state){
  busy=state
  modal.querySelectorAll('button,input').forEach(el=>el.disabled=state)
  save.disabled=state||!pending
 }
 modal.oncancel=e=>{if(busy)e.preventDefault()}
 modal.onclose=()=>{form.reset();modal.oncancel=null;modal.onclose=null}
 file.onchange=async()=>{
  pending=null;msg.textContent='';lock(true)
  try{if(file.files[0])pending=await convertLogo(file.files[0])}
  catch(err){msg.textContent=err.message}
  finally{preview.src=pending||logo;lock(false)}
 }
 async function change(value){
  if(shared&&!confirm('Aplicar esta alteração à logo pública da locadora?'))return
  lock(true)
  try{
   if(shared)await request(logoPath,{logo:value},'PATCH')
   else if(value)localStorage.setItem(logoKey,value)
   else localStorage.removeItem(logoKey)
   displayLogo(value);preview.src=logo;pending=null;file.value=''
   msg.textContent=value?'Logo salva.':'Logo padrão restaurada.'
  }catch(err){msg.textContent='Falha ao salvar. '+err.message}
  finally{lock(false)}
 }
 save.onclick=()=>change(pending)
 reset.onclick=()=>change(null)
 form.onsubmit=async e=>{
  e.preventDefault()
  const [old,next,repeat]=form.elements,out=form.querySelector('output')
  if(next.value!==repeat.value){out.textContent='As novas senhas não coincidem.';return}
  if(next.value===old.value){out.textContent='Escolha uma senha diferente da atual.';return}
  lock(true);out.textContent='Verificando…'
  let check
  try{
   check=await request('/auth/v1/token?grant_type=password',{email:session.user.email,password:old.value},'POST',null)
   if(check.user.id!==session.user.id||!check.access_token)throw Error('Conta inválida.')
   await request('/auth/v1/user',{password:next.value,current_password:old.value},'PUT',check.access_token)
   form.reset();alert('Senha alterada. Entre novamente com a nova senha.');logout()
  }catch(err){out.textContent=err.message==='E-mail ou senha incorretos.'?'Senha atual incorreta.':err.message}
  finally{
   if(check?.access_token)request('/auth/v1/logout?scope=local',null,'POST',check.access_token).catch(()=>{})
   lock(false)
  }
 }
 modal.showModal()
}
login()
fetchLogo()
