const $=s=>document.querySelector(s), main=$('main'), modal=$('dialog')
const brand='<div class="brand"><img src="marca/logo-padrao.svg?v=azul01" alt="RN"><div>Locadora de Carros RN<small>GESTÃO DE FROTA</small></div></div>'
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
function passwordEyes(container){
 container.querySelectorAll('input[type=password]').forEach(input=>{
  const wrap=document.createElement('div'),button=document.createElement('button')
  const label=input.parentElement
  const title=document.createElement('label')
  input.id='rn-pass-'+input.autocomplete+'-'+Array.from(container.querySelectorAll('input')).indexOf(input)
  title.htmlFor=input.id;title.textContent=label.textContent
  wrap.style.cssText='display:flex;align-items:center;position:relative;margin:6px 0 12px'
  input.style.cssText='width:100%;min-width:0;padding-right:48px'
  button.type='button'
  button.style.cssText='position:absolute;right:1px;display:grid;place-items:center;width:42px;height:40px;padding:0;border:0;background:transparent'
  function draw(){
   const visible=input.type==='text'
   button.title=visible?'Ocultar senha':'Mostrar senha'
   button.setAttribute('aria-label',button.title)
   button.setAttribute('aria-pressed',String(visible))
   button.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/>'+(visible?'<path d="M3 3L21 21"/>':'')+'</svg>'
  }
  button.onclick=()=>{input.type=input.type==='password'?'text':'password';draw()}
  label.replaceWith(title,wrap);wrap.append(input,button);draw()
 })
}
function login(){
 remoteMark=null
 session=null;db=[];modal.close()
 main.innerHTML='<article class="login">'+branding()+'<h1>Acessar sistema</h1><form><label>Usuário ou e-mail<input type="text" value="Nobre" autocapitalize="none" autocomplete="username" required></label><label>Senha<input type="password" autocomplete="current-password" required></label><button class="primary">Entrar</button><output></output></form></article>'
 passwordEyes(main)
 if(!window.config){$('output').textContent='Configure as duas variáveis na Vercel e faça o deploy.';$('.login .primary').disabled=true;return}
 $('form').onsubmit=async e=>{
 e.preventDefault();const f=e.target;f.querySelector('.primary').disabled=true
 try{
 const username=f[0].value.trim(),password=f[1].value
 if(username.toLowerCase()==='nobre'){
  const res=await fetch('/api/nobre',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username,password})})
  const result=await res.json()
  if(!res.ok||!result.access_token)throw Error(result.message||'Confira a senha.')
  session=result
 }else if(username.includes('@')){
  session=await request('/auth/v1/token?grant_type=password',{email:username,password},'POST',null)
 }else throw Error('Use Nobre ou o e-mail cadastrado.')
 if(!(await request('/rest/v1/rn_acesso?select=usuario')).length)throw Error('Usuário sem permissão. Confira rn_acesso.')
 await loadData()
 }catch(err){session=null;f.querySelector('output').textContent=err.message;f.querySelector('.primary').disabled=false}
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
 await readBranding(uid)
 if(session?.user.id!==uid)return
 db=next;if(!by(1,car))car='';render()
}
function grid(head,rows){
 return '<div class="box"><table><thead><tr>'+head.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((c,i)=>'<td data-label="'+esc(head[i])+'">'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(rows.length?'':'<p style="padding:0 18px">Nenhum registro encontrado.</p>')+'</div>'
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
 return '<select aria-label="'+label+'" onchange="'+filter+'=Number(this.value);render()">'+
  years.map(y=>option(y,y||'Todos',Number(selected))).join('')+'</select>'
}
function records(){
 if(page===1&&modelYear)return db[1].filter(v=>v.ano==modelYear)
 if(page===3&&rentalYear)return db[3].filter(x=>+x.data_inicio.slice(0,4)<=rentalYear&&(!x.data_fim||+x.data_fim.slice(0,4)>=rentalYear))
 return page>=4?period(page):db[page]
}
function dateControl(k,l,attr,value){
 const label=l.replaceAll('_',' ')
 return '<div><label>'+label+'<input type="date" style="min-width:0" '+attr+' value="'+esc(value)+'" oninput="this.parentElement.nextElementSibling.firstElementChild.value=this.value.slice(0,4)"></label>'+
 '<label>Ano · '+label+'<input type="text" inputmode="numeric" maxlength="4" pattern="[1-9][0-9]{3}" title="Digite o ano com quatro números" placeholder="AAAA" value="'+esc(value?.slice(0,4))+'" oninput="changeDateYear(this)"></label></div>'
}
function changeDateYear(field){
 const input=field.closest('div').querySelector('input[type=date]')
 if(!field.value){input.value='';return}
 if(!/^[1-9][0-9]{3}$/.test(field.value))return
 const start=field.form.elements.data_inicio?.value
 input.value=withYear(input.value||start||today(),field.value)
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
 main.innerHTML=printLayer()+'<header>'+branding()+'<nav>'+names.map((n,i)=>btn(n,'page='+i+';render()',i===page?'active':'')).join('')+'</nav>'+'<div style="display:flex">'+btn('Configurações','preferences()')+btn('Sair','logout()')+'</div>'+'</header><section><div class="row"><h1>'+names[page]+'</h1>'+btn('Atualizar','refresh()')+(page&&page<6?btn('+ '+singular[page],'edit()','primary'):btn('Imprimir','print()'))+'</div><div class="row">'+yearBar()+(financial?'<select aria-label="Mês" onchange="month=this.value;render()">'+option('','Ano inteiro',month)+months.map((m,i)=>option(i+1,m,month)).join('')+'</select><select aria-label="Veículo" onchange="car=this.value;render()">'+option('','Toda a frota',car)+db[1].map(v=>option(v.id,vehicle(v),car)).join('')+'</select>':'')+(page&&page<6?'<input type="search" placeholder="Pesquisar…" oninput="searchRows(this.value)">':'')+btn('Exportar planilha (.xlsx)','excel()','primary')+btn('CSV','csv()')+'</div>'+(!page||page===6?dashboard():list())+'</section>'
}
function searchRows(q){document.querySelectorAll('tbody tr').forEach(r=>r.hidden=!r.textContent.toLowerCase().includes(q.toLowerCase()))}
function exportTables(){
 return [...document.querySelectorAll('section table')].map((table,i)=>{
  const head=[...table.tHead.rows[0].cells].map(c=>c.textContent).filter(h=>h!=='Ações')
  const rows=[...table.tBodies[0].rows].filter(r=>!r.hidden).map(r=>[...r.cells].slice(0,head.length).map(c=>c.innerText))
  if(head.includes('Caução')){
   head.push('Devolvida')
   for(const row of rows){const [amount,flag]=row[5].split(' · ');row[5]=amount;row.push(flag?'Sim':'Não')}
  }
  const title=page===6||!page?(i?'Resumo anual':'Por veículo'):names[page]
  const context=(!page||page>=4)?[year,i||!month?'Ano inteiro':months[month-1],car?vehicle(by(1,car)):'Toda a frota'].join('   •   '):page===3&&rentalYear?'Ano '+rentalYear:page===1&&modelYear?'Modelo '+modelYear:''
  return {title,head,rows,context}
 })
}
function downloadFile(data,type,extension){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([data],{type}))
 a.download='RN - '+names[page]+'.'+extension
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function csv(){
 const line=row=>row.map(v=>'"'+v.replace(/^[\s]*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(';')
 const blocks=exportTables().map(t=>[t.head,...t.rows].map(line).join('\r\n'))
 downloadFile('\ufeff'+blocks.join('\r\n\r\n'),'text/csv;charset=utf-8','csv')
}
// Arquivo ZIP sem compressão para os componentes XML da pasta de trabalho.
function packWorkbook(files){
 const encode=s=>new TextEncoder().encode(s)
 const parts=[],directory=[]
 let offset=0
 function header(...values){
  const bytes=[]
  for(const [v,n] of values)for(let i=0;i<n;i++)bytes.push((v>>>(8*i))&255)
  return Uint8Array.from(bytes)
 }
 for(const [path,text] of Object.entries(files)){
  const name=encode(path),data=encode(text)
  let crc=-1
  for(const b of data){
   crc^=b
   for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
  }
  const fields=[[20,2],[0,2],[0,2],[0,2],[33,2],[~crc,4],[data.length,4],[data.length,4],[name.length,2],[0,2]]
  const local=header([0x04034b50,4],...fields)
  parts.push(local,name,data)
  directory.push(header([0x02014b50,4],[20,2],...fields,[0,2],[0,2],[0,2],[0,4],[offset,4]),name)
  offset+=local.length+name.length+data.length
 }
 const count=directory.length/2,size=directory.reduce((a,b)=>a+b.length,0)
 return new Blob([...parts,...directory,header([0x06054b50,4],[0,2],[0,2],[count,2],[count,2],[size,4],[offset,4],[0,2])])
}
function workbook(tables){
 const xml=s=>esc(String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,''))
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const links=body=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+body+'</Relationships>'
 const link=(id,type,path)=>'<Relationship Id="r'+id+'" Type="'+rel+'/'+type+'" Target="'+path+'"/>'
 const override=(path,type)=>'<Override PartName="/xl/'+path+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.'+type+'+xml"/>'
 const files={}
 files['[Content_Types].xml']='<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+override('workbook','sheet.main')+override('styles','styles')+tables.map((t,i)=>override('worksheets/sheet'+i,'worksheet')).join('')+'</Types>'
 files['_rels/.rels']=links(link(1,'officeDocument','xl/workbook.xml'))
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+tables.map((t,i)=>'<sheet name="'+xml(t.title)+'" sheetId="'+(i+1)+'" r:id="r'+i+'"/>').join('')+'</sheets></workbook>'
 files['xl/_rels/workbook.xml.rels']=links(link('S','styles','styles.xml')+tables.map((t,i)=>link(i,'worksheet','worksheets/sheet'+i+'.xml')).join(''))
 const fonts=[['233449',11],['FFFFFF',11,1],['FFFFFF',18,1],['CFDCE9',10],['17304A',14,1],['08644F',14,1],['13549E',14,1],['435975',10,1],['08644F',11,1],['13549E',11,1],['23598A',11,1]].map(([color,size,bold])=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Calibri"/></font>')
 const fills=['none','gray125','17283D','1565C0','F2F6FA','E5F6F0','E0EEFF','E7EFF9','294460'].map((c,i)=>'<fill>'+(i<2?'<patternFill patternType="'+c+'"/>':'<patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill>')+'</fill>')
 const styles=[[0,0],[2,2],[3,2],[1,8],[0,4],[0,0,164],[0,4,164],[7,7],[4,7,164],[5,5,164],[6,6,164],[8,5,0,'center'],[9,6,0,'center'],[10,7,0,'center'],[2,3,0,'center'],[4,7],[7,5],[7,6],[0,0,165],[0,4,165],[0,0,166],[0,4,166]].map(([font,fill,num=0,align])=>'<xf xfId="0" fontId="'+font+'" fillId="'+fill+'" borderId="0" numFmtId="'+num+'" applyNumberFormat="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment horizontal="'+(align||(num?'right':'left'))+'" indent="'+(align?0:1)+'" vertical="center" wrapText="1"/></xf>')
 files['xl/styles.xml']='<styleSheet xmlns="'+ns+'"><numFmts count="3"><numFmt numFmtId="164" formatCode="&quot;R$&quot; #,##0.00;[Blue]-&quot;R$&quot; #,##0.00"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="#,##0"/></numFmts><fonts count="11">'+fonts.join('')+'</fonts><fills count="9">'+fills.join('')+'</fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="22">'+styles.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'
 const col=i=>String.fromCharCode(65+i)
 const cell=(ref,v,s)=>'<c r="'+ref+'" s="'+s+'" '+(typeof v==='number'?'><v>'+v+'</v>':'t="inlineStr"><is><t xml:space="preserve">'+xml(String(v).slice(0,32767))+'</t></is>')+'</c>'
 const row=(n,h,c)=>'<row r="'+n+'" ht="'+h+'" customHeight="1">'+c+'</row>'
 tables.forEach(({head,rows,title,context},i)=>{
  const last=col(head.length-1),prev=col(head.length-2),end=rows.length+5
  const cash=head.map(h=>['Mensal','Caução','Valor','Receitas','Despesas','Saldo'].includes(h))
  const widths=head.map((h,j)=>Math.max(cash[j]?25:19,h.length+8,({Veículo:32,Cliente:28,Nome:32,Descrição:40,Mês:24})[h]||0))
  const sums=head.map(()=>0)
  for(const r of rows)r.forEach((v,j)=>{widths[j]=Math.max(widths[j],Math.min(50,v.length+6))})
  let detail=''
  rows.forEach((r,k)=>{
   const lines=Math.max(1,...r.map((v,j)=>v.split('\n').reduce((n,t)=>n+Math.max(1,Math.ceil(t.length/(widths[j]-6))),0)))
   detail+=row(k+6,Math.min(400,10+16*lines),r.map((v,j)=>{
    const ref=col(j)+(k+6),h=head[j],alt=k%2
    if(cash[j]&&v.includes('R$')){
     const amount=Number(v.replace(/[^0-9,-]/g,'').replace(',','.'))
     if(Number.isFinite(amount)){sums[j]+=Math.round(amount*100);return cell(ref,amount,5+alt)}
    }
    if(['Data','Início','Fim'].includes(h)&&/^\d{2}\/\d{2}\/\d{4}$/.test(v)){
     const [d,m,y]=v.split('/').map(Number)
     return cell(ref,Date.UTC(y,m-1,d)/86400000+25569,18+alt)
    }
    if((h.startsWith('KM')||h==='Última troca')&&/^\d+$/.test(v))return cell(ref,Number(v),20+alt)
    if(['Situação','Devolvida','Fim'].includes(h)){
     const style=({'Disponível':11,'Alugado':13,'Inativo':12,'Sim':11,'Não':12,'Em aberto':13})[v]
     if(style)return cell(ref,v,style)
    }
    return cell(ref,v,alt?4:0)
   }).join(''))
  })
  const positive=j=>head[j]==='Receitas'||(head[j]==='Valor'&&title==='Receitas')||(head[j]==='Saldo'&&sums[j]>=0)
  const negative=j=>head[j]==='Despesas'||(head[j]==='Valor'&&title==='Despesas')||(head[j]==='Saldo'&&sums[j]<0)
  const formula=(ref,style,fn,j,value)=>rows.length?'<c r="'+ref+'" s="'+style+'"><f>SUBTOTAL('+fn+','+col(j)+'6:'+col(j)+end+')</f><v>'+value+'</v></c>':cell(ref,0,style)
  const first=cash.indexOf(true),span=first<0?head.length:first
  const merges=['A1:'+prev+'1','A2:'+last+'2']
  if(span>1)merges.push('A3:'+col(span-1)+'3','A4:'+col(span-1)+'4')
  let labels=cell('A3','REGISTROS VISÍVEIS',7),values=formula('A4',15,103,0,rows.length)
  cash.forEach((isCash,j)=>{
   if(!isCash)return
   labels+=cell(col(j)+'3',head[j]==='Valor'?'VALOR TOTAL':head[j].toUpperCase(),positive(j)?16:negative(j)?17:7)
   values+=formula(col(j)+'4',positive(j)?9:negative(j)?10:8,109,j,sums[j]/100)
  })
  const body=row(1,40,cell('A1',title,1)+cell(last+'1','RN',14))+
   row(2,26,cell('A2',['Locadora de Carros RN',context,'Emitido em '+date(today())].filter(Boolean).join('    •    '),2))+
   row(3,22,labels)+row(4,32,values)+row(5,28,head.map((h,j)=>cell(col(j)+'5',h,3)).join(''))+detail
  files['xl/worksheets/sheet'+i+'.xml']='<worksheet xmlns="'+ns+'"><sheetPr><tabColor rgb="FF1565C0"/><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="5" topLeftCell="A6" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,j)=>'<col min="'+(j+1)+'" max="'+(j+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A5:'+last+end+'"/><mergeCells count="'+merges.length+'">'+merges.map(ref=>'<mergeCell ref="'+ref+'"/>').join('')+'</mergeCells><pageMargins left="0.3" right="0.3" top="0.5" bottom="0.5" header="0.2" footer="0.2"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/><headerFooter><oddFooter>&amp;LLocadora RN&amp;RPágina &amp;P de &amp;N</oddFooter></headerFooter></worksheet>'
 })
 return packWorkbook(files)
}
function excel(){
 downloadFile(workbook(exportTables()),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','xlsx')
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
 if(k==='ano')return '<label>Ano do veículo<input'+attr+' type="number" min="1950" max="2100" step="1" inputmode="numeric" placeholder="Ex.: 2020" value="'+esc(x[k])+'"></label>'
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
function showDependencies(p,id){
 const item=by(p,id)
 if(!item)return false
 const groups=(p===1?[3,4,5]:[3]).map(t=>[t,db[t].filter(x=>p===1?x.veiculo_id===id:x.cliente_id===id)])
 if(!groups.some(([,rows])=>rows.length))return false
 const title=p===1?vehicle(item):item.nome
 let html='<div class="row"><h2>Exclusão bloqueada</h2>'+btn('Fechar','modal.close()')+'</div>'+
 '<p><b>'+esc(title)+'</b> tem registros vinculados. Confira os dados de todos os anos antes de excluir. Nada foi apagado.</p>'
 for(const [t,rows] of groups){
  if(!rows.length)continue
  html+='<details open><summary style="cursor:pointer"><b>'+names[t]+' ('+rows.length+')</b></summary>'
  for(const x of rows){
   const info=t===3?date(x.data_inicio)+' até '+date(x.data_fim)+' · '+(p===1?client(x.cliente_id):veh(x.veiculo_id)):
    date(x.data)+' · '+esc(x.tipo||x.categoria)+' · '+money(x.valor)
   html+='<div class="row" style="border-bottom:1px solid var(--line);padding-bottom:8px"><span style="flex:1;min-width:140px;overflow-wrap:anywhere">#'+x.id+' · '+info+'</span>'+btn('Ver e editar','openDependency('+t+','+x.id+')')+'</div>'
  }
  html+='</details>'
 }
 if(p===1&&item.ativo){
  const pending=groups[0][1].some(l=>!l.data_fim||l.data_fim>today())
  html+=pending?'<p>Confira as locações abertas ou futuras antes de inativar.</p>':
   '<p>Para retirar o veículo das novas locações e manter o histórico, você pode inativá-lo.</p>'+btn('Inativar veículo','deactivateVehicle('+id+')','primary')
 }
 modal.innerHTML=html
 modal.showModal()
 return true
}
function openDependency(t,id){
 const x=by(t,id)
 modal.close()
 page=t
 if(t===3)rentalYear=''
 else{year=+x.data.slice(0,4);month='';car=x.veiculo_id}
 render();edit(id)
}
async function deactivateVehicle(id){
 if(page!==1||!by(1,id)?.ativo)return
 if(!confirm('Inativar '+vehicle(by(1,id))+'? O histórico será mantido. Você poderá reativar em Editar.'))return
 modal.close()
 try{
  await request('/rest/v1/rn_veiculos?id=eq.'+id,{ativo:0},'PATCH')
  await refresh()
 }catch(err){alert(err.message)}
}
async function removeRow(id){
 const p=page,uid=session?.user.id
 try{
  if(p===1||p===2){
   await loadData()
   if(page!==p||session?.user.id!==uid||modal.open)return
   if(!by(p,id))return alert('Este registro já não está disponível.')
   if(showDependencies(p,id))return
  }
  const label=p===1?vehicle(by(p,id)):p===2?by(p,id).nome:singular[p]+' #'+id
  if(!confirm('Excluir '+label+'? Esta ação é permanente.'))return
  await request('/rest/v1/rn_'+tables[p]+'?id=eq.'+id,null,'DELETE')
  await refresh()
 }catch(err){alert(err.message)}
}
async function refresh(){try{await loadData()}catch(err){alert('Não foi possível atualizar. '+err.message)}}
const logoKey='rn.logo.'+window.config?.url
const standardLogo='marca/logo-padrao.svg?v=azul01'
const validLogo=s=>typeof s==='string'&&s.length<=180000&&/^data:image\/(webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(s)
let logo=standardLogo,shared=false
try{const cached=localStorage.getItem(logoKey);if(validLogo(cached))logo=cached}catch{}
function branding(){
 return brand.replace('marca/logo-padrao.svg?v=azul01',logo).replace('<img ','<img style="width:auto;max-width:108px;height:48px;object-fit:contain" ')
}
const logoSQL=`begin;
create table if not exists public.rn_marca (
 id integer primary key check (id=1),
 logo text check (length(logo)<=180000)
);
alter table public.rn_marca enable row level security;
revoke all on public.rn_marca from public,anon,authenticated;
grant select (id,logo) on public.rn_marca to anon,authenticated;
grant update (logo) on public.rn_marca to authenticated;
drop policy if exists ver_logo on public.rn_marca;
drop policy if exists editar_logo on public.rn_marca;
create policy ver_logo on public.rn_marca for select to anon,authenticated using (true);
create policy editar_logo on public.rn_marca for update to authenticated
 using (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())))
 with check (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())));
insert into public.rn_marca(id) values(1) on conflict do nothing;

create table if not exists public.rn_impressao (
 id integer primary key check (id=1),
 imagem text check (length(imagem)<=180000),
 intensidade integer not null default 10 check (intensidade between 3 and 30)
);
alter table public.rn_impressao enable row level security;
revoke all on public.rn_impressao from public,anon,authenticated;
grant select on public.rn_impressao to authenticated;
grant update (imagem,intensidade) on public.rn_impressao to authenticated;
drop policy if exists equipe_impressao on public.rn_impressao;
create policy equipe_impressao on public.rn_impressao for all to authenticated
 using (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())))
 with check (exists(select 1 from public.rn_acesso where usuario=(select auth.uid())));
insert into public.rn_impressao(id) values(1) on conflict do nothing;
notify pgrst, 'reload schema';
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
async function convertLogo(file,forPrint=false){
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5242880)throw Error('Escolha PNG, JPEG ou WebP de até 5 MB.')
 const img=await createImageBitmap(file)
 try{
  const canvas=document.createElement('canvas')
  for(const w of (forPrint?[1600,1200,900,640,480,320]:[480,320,200])){
   const scale=Math.min(1,w/img.width,(forPrint?w:w/2)/img.height)
   canvas.width=Math.max(1,Math.round(img.width*scale))
   canvas.height=Math.max(1,Math.round(img.height*scale))
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height)
   const data=canvas.toDataURL('image/webp',0.9)
   if(validLogo(data))return data
  }
  throw Error('Escolha uma imagem menor.')
 }finally{img.close()}
}
function watermarkKey(){
 return 'rn.print.'+window.config?.url+'.'+session?.user?.id
}
function localMark(){
 try{
  const item=JSON.parse(localStorage.getItem(watermarkKey()))
  if(item&&validLogo(item.image))return {image:item.image,opacity:Math.max(3,Math.min(30,Number(item.opacity)||10))}
 }catch{}
 return {image:'',opacity:10}
}
let remoteMark=null
const markPath='/rest/v1/rn_impressao?id=eq.1&select=imagem,intensidade'
function savedMark(){return remoteMark||localMark()}
async function readBranding(uid){
 await fetchLogo()
 if(session?.user.id!==uid)return
 try{
  const rows=await request(markPath)
  if(session?.user.id===uid&&rows?.length===1){
   remoteMark={image:validLogo(rows[0].imagem)?rows[0].imagem:'',opacity:rows[0].intensidade||10}
  }
 }catch{/* Sem a migração, preservar a imagem local. */}
}
function printLayer(){
 const mark=savedMark()
 if(!mark.image)return ''
 return `<style>
 #rn-watermark{position:fixed;left:16%;top:20%;width:68%;height:60%;object-fit:contain;pointer-events:none;visibility:hidden;z-index:1000}
 @media print{#rn-watermark{visibility:visible;print-color-adjust:exact;-webkit-print-color-adjust:exact}dialog{display:none!important}}
 </style><img id="rn-watermark" alt="" aria-hidden="true" style="opacity:${mark.opacity/100}" src="${mark.image}">`
}
function markControls(){
 const mark=savedMark()
 return `<hr style="border:0;border-top:1px solid #ddd;margin:24px 0">
 <h3>Marca d’água na impressão</h3>
 <p>Use uma imagem no centro das páginas impressas ou salvas em PDF. ${remoteMark?'Sincronizada com a equipe.':'Salva apenas neste navegador.'}</p>
 <label>Imagem da marca d’água<input id="markFile" type="file" accept="image/png,image/jpeg,image/webp"></label>
 <small>PNG, JPEG ou WebP de até 5 MB</small>
 <div style="position:relative;display:grid;place-items:center;min-height:160px;background:white;border:1px solid #ddd;border-radius:8px;margin:14px 0;overflow:hidden">
 <span id="markSample">Prévia da impressão</span>
 <img id="markPreview" alt="" style="position:absolute;left:16%;top:10%;width:68%;height:80%;object-fit:contain" hidden>
 </div>
 <label>Intensidade · <span id="markLevel"></span><input id="markStrength" type="range" min="3" max="30" value="${mark.opacity}"></label>
 <div class="row"><button type="button" class="primary" id="markSave">Salvar marca d’água</button>
 <button type="button" id="markRemove">Remover</button></div>
 <output role="status" id="markMessage"></output>`
}
function bindMark(lock){
 let image=savedMark().image
 if(remoteMark&&!image&&localMark().image){
  image=localMark().image
  $('#markStrength').value=localMark().opacity
  $('#markMessage').textContent='Imagem encontrada neste dispositivo. Clique em Salvar para sincronizar.'
 }
 const input=$('#markFile'),preview=$('#markPreview'),strength=$('#markStrength'),msg=$('#markMessage')
 function show(){
  preview.hidden=!image
  if(image)preview.src=image
  else preview.removeAttribute('src')
  preview.style.opacity=Number(strength.value)/100
  $('#markLevel').textContent=strength.value+'%'
  $('#markSample').textContent=image?'Locadora de Carros RN · Relatório':'Escolha uma imagem para ver a prévia'
 }
 strength.oninput=()=>{show();msg.textContent='Clique em Salvar para aplicar.'}
 input.onchange=async()=>{
  const file=input.files[0]
  if(!file)return
  lock(true)
  try{
   image=await convertLogo(file,true)
   show();msg.textContent='Clique em Salvar para aplicar.'
  }catch(err){input.value='';msg.textContent=err.message}
  finally{lock(false)}
 }
 async function writeMark(remove){
  if(!remove&&!image){msg.textContent='Escolha uma imagem primeiro.';return}
  if(remoteMark&&!confirm(remove?'Remover a marca d’água da equipe?':'Salvar esta marca d’água para toda a equipe?'))return
  const value={image:remove?'':image,opacity:remove?10:Number(strength.value)}
  lock(true)
  try{
   if(remoteMark){
    await request(markPath,{imagem:value.image||null,intensidade:value.opacity},'PATCH')
    remoteMark=value
    try{localStorage.removeItem(watermarkKey())}catch{}
   }else if(remove)localStorage.removeItem(watermarkKey())
   else localStorage.setItem(watermarkKey(),JSON.stringify(value))
   image=value.image;strength.value=value.opacity;input.value='';show();render()
   msg.textContent=remove?'Marca removida.':remoteMark?'Marca sincronizada com a equipe.':'Salva apenas neste navegador.'
  }catch(err){msg.textContent='Erro ao salvar. '+err.message}
  finally{lock(false)}
 }
 $('#markSave').onclick=()=>writeMark(false)
 $('#markRemove').onclick=()=>writeMark(true)
 show()
}
function preferences(){
 modal.innerHTML=`<div class="row"><h2>Configurações</h2>${btn('Fechar','modal.close()')}</div>
 <h3>Logo da locadora</h3>
 <div class="row"><img id="preview" alt="Prévia da logo" style="object-fit:contain;background:#0F172A;border-radius:8px;padding:6px" width="128" height="72" src="${logo}">
 <small>PNG, JPEG ou WebP até 5 MB<br>${shared?'Visível no login público e no painel da equipe.':'Salva apenas neste navegador.'}</small></div>
 <label>Escolher imagem<input type="file" accept="image/png,image/jpeg,image/webp"></label>
 <button id="saveLogo" class="primary" disabled>Salvar logo</button> <button id="resetLogo">Restaurar padrão</button>
 <output id="logoMsg" role="status"></output>
 ${shared&&remoteMark?'':'<details><summary>Sincronizar logo e marca d’água</summary><p>Execute este SQL uma vez no Supabase e recarregue a página. Depois, salve as imagens pelo computador. A logo ficará pública no login e os usuários autorizados poderão alterá-la.</p><textarea readonly rows="5" style="width:100%" onclick="this.select()">'+esc(logoSQL)+'</textarea></details>'}
 ${markControls()}
 <hr style="border:0;border-top:1px solid #ddd;margin:24px 0">
 <form><h2>Alterar minha senha</h2><p>${esc(session.user.email)}</p>
 <label>Senha atual<input type="password" autocomplete="current-password" required></label>
 <label>Nova senha (mínimo de 8 caracteres)<input type="password" autocomplete="new-password" minlength="8" required></label>
 <label>Confirme a nova senha<input type="password" autocomplete="new-password" required></label>
 <button class="primary">Alterar senha</button><output role="status"></output></form>`
 const form=modal.querySelector('form'),file=modal.querySelector('[type=file]'),save=$('#saveLogo'),reset=$('#resetLogo'),preview=$('#preview'),msg=$('#logoMsg')
 let pending=null,busy=false
 if(shared&&logo===standardLogo){
  try{const cached=localStorage.getItem(logoKey)
   if(validLogo(cached)){
    pending=cached;preview.src=cached;save.disabled=false
    msg.textContent='Logo encontrada neste dispositivo. Clique em Salvar logo para sincronizar.'
   }
  }catch{}
 }
 function lock(state){
  busy=state
  modal.querySelectorAll('button,input').forEach(el=>el.disabled=state)
  save.disabled=state||!pending
 }
 passwordEyes(form)
 bindMark(lock)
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
   if(shared){await request(logoPath,{logo:value},'PATCH');try{localStorage.removeItem(logoKey)}catch{}}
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
  const [old,next,repeat]=form.querySelectorAll("input"),out=form.querySelector('output')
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
