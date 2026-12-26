import {createWebWallpaper} from './wallpaper.js';
const native=!!document.querySelector('meta[name=kuakua-native]');
const origins=['https://yobsaopeelfcmwyozmju.supabase.co/functions/v1/kuakua','https://yobsaopeelfcmwyozmju.functions.supabase.co/kuakua'];
const KEY='kuakua.pwa.supabase.token.v1',PENDING_KEY='kuakua.pwa.supabase.pending-registration.v1';
const fromLink=/^#invite=(KK-[A-F0-9]{20})$/i.exec(location.hash)?.[1]?.toUpperCase()||'';
let lastInvite='',connectionStatus='',networkTesting=false;
const WALL_KEY='kuakua.wallpaper.strength.v1';
const wallBridge=createWebWallpaper();
function clampWallStrength(v){const n=Number(v);return Number.isFinite(n)?Math.max(0,Math.min(60,Math.round(n))):24}
let wallStrength=24,wallState={hasImage:false,busy:false,revision:0,error:''},wallTimer=null,wallPollCount=0;
try{const v=localStorage.getItem(WALL_KEY);if(v!==null)wallStrength=clampWallStrength(v)}catch{}
function readWallpaper(){if(!wallBridge)return wallState;try{const v=JSON.parse(wallBridge.status());return {hasImage:!!v.hasImage,busy:!!v.busy,revision:Number(v.revision)||0,error:typeof v.error==='string'?v.error:'',source:typeof v.source==='string'&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v.source)?v.source:''}}catch{return {...wallState,busy:false,error:'无法读取本机壁纸状态。'}}}
function applyWallpaper(){
 const html=document.documentElement;
 html.classList.toggle('has-wallpaper',wallState.hasImage&&wallStrength>0);
 html.style.setProperty('--wallpaper-opacity',String(wallStrength/100));
 html.style.setProperty('--wallpaper-image',wallState.hasImage&&wallState.source?'url("'+wallState.source+'")':'none');
}
function syncWallpaper(){wallState=readWallpaper();applyWallpaper()}
function watchWallpaper(){
 if(wallTimer)clearInterval(wallTimer);wallPollCount=0;
 wallTimer=setInterval(()=>{
  const prev=wallState;syncWallpaper();
  if(!wallState.busy||++wallPollCount>600){clearInterval(wallTimer);wallTimer=null;if(page==='wallpaper')render();if(wallState.error)flash(wallState.error)}
  else if(page==='wallpaper'&&(!prev.busy||prev.revision!==wallState.revision))render();
 },250);
}
function setWallStrength(value){wallStrength=clampWallStrength(value);try{localStorage.setItem(WALL_KEY,String(wallStrength))}catch{}applyWallpaper();const label=document.getElementById('wall-strength-label');if(label)label.textContent=wallStrength+'%'}
function wallpaperPage(){
 return head('自定义壁纸',true)+'<main><div class="wall-preview" aria-label="壁纸预览"><span>'+ (wallState.hasImage?'壁纸预览':'默认背景') +'</span><article><strong>这一刻，值得被夸奖</strong><p>示例预览 · 不是实际帖子</p></article></div><div class="wall-controls"><button class="primary" data-action="wall-choose" '+(wallState.busy?'disabled':'')+'>'+(wallState.busy?'正在选择或处理图片…':wallState.hasImage?'更换壁纸':'从相册选择壁纸')+'</button><div class="wall-range"><label for="wall-strength">壁纸显示强度 <strong id="wall-strength-label">'+wallStrength+'%</strong></label><input id="wall-strength" type="range" min="0" max="60" value="'+wallStrength+'" aria-label="壁纸显示强度" '+(!wallState.hasImage?'disabled':'')+'></div><p class="note">图片只保存在当前设备，不会上传到夸夸服务器。增大显示强度会让壁纸更明显。</p>'+btn('恢复默认背景','wall-clear','','secondary')+(wallState.error?'<p class="error">'+esc(wallState.error)+'</p>':'')+'</div></main>';
}

let token='',pending=null;try{token=localStorage.getItem(KEY)||'';const v=JSON.parse(localStorage.getItem(PENDING_KEY)||'null');if(v&&/^KK-[A-F0-9]{20}$/.test(v.code)&&/^[a-f0-9]{64}$/.test(v.token))pending=v}catch{}
function registrationAttempt(code){
 if(!/^KK-[A-F0-9]{20}$/.test(code))throw Error('请输入正确的邀请码。');
 if(pending?.code===code)return pending;
 const candidate={code,token:Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('')};
 // Never submit an invitation unless its recovery credential has first been durably saved.
 try{localStorage.setItem(PENDING_KEY,JSON.stringify(candidate));if(localStorage.getItem(PENDING_KEY)!==JSON.stringify(candidate))throw Error()}catch{throw Error('无法保存注册凭据。请检查应用存储权限后再试，以免浪费邀请码。')}
 pending=candidate;return candidate;
}
function finishRegistration(){if(!pending)return;try{if(localStorage.getItem(KEY)===pending.token){localStorage.removeItem(PENDING_KEY);pending=null}}catch{}}

let s=null,page='feed',tab='received',pid='',backTo='feed',composeBack='detail',visibility='public',draft='',postDraft='',busy=false,prompt=null,installed=native||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const app=document.querySelector('#app'),dialog=document.querySelector('#dialog'),toast=document.querySelector('#toast');
const esc=o=>String(o??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icon=i=>'<svg class="icon" aria-hidden="true"><use href="#'+i+'"/></svg>';
const btn=(l,a,i='',cls='linkbtn',ico='')=>'<button type="button" class="'+cls+'" data-action="'+a+'" data-id="'+esc(i)+'">'+(ico?icon(ico):'')+esc(l)+'</button>';
const ib=(l,a,i,ico,cls='icon-btn')=>'<button type="button" class="'+cls+'" title="'+esc(l)+'" aria-label="'+esc(l)+'" data-action="'+a+'" data-id="'+esc(i)+'">'+icon(ico)+'</button>';
const fmt=t=>{let d=Math.max(0,Date.now()-t);return d<60000?'刚刚':d<3600000?Math.floor(d/60000)+' 分钟前':d<86400000?Math.floor(d/3600000)+' 小时前':new Date(t).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'})};
const getPost=i=>s?.posts.find(p=>p.id===i);
const mine=p=>p.author==='me';
const received=()=>s.replies.filter(r=>mine(getPost(r.postId)||{})&&!r.hidden);
const saved=()=>received().filter(r=>s.favorites.some(f=>f.replyId===r.id));
const marked=i=>s.favorites.some(f=>f.replyId===i);
const empty=(h,t)=>'<div class="empty">'+icon('heart')+'<h3>'+esc(h)+'</h3><p>'+esc(t)+'</p></div>';
let toastTimer;function flash(t){clearTimeout(toastTimer);toast.textContent=t;toast.hidden=false;toastTimer=setTimeout(()=>toast.hidden=true,3500)}
function error(t){const e=document.querySelector('#form-error');if(e){e.textContent=t;e.hidden=false}else flash(t)}
function remember(t){if(t!==token)stateFetchedAt=0;token=t;try{if(t)localStorage.setItem(KEY,t);else localStorage.removeItem(KEY)}catch{flash('无法保存账号，关闭应用可能丢失账号。')}}
let transportId=0;
function nativeRequest(bridge,path,data,secret,timeoutMs=28000,pollMs=100,route=0){
 return new Promise((resolve,reject)=>{
  const id=String(++transportId),deadline=Date.now()+timeoutMs;
  const cancel=()=>{try{bridge.cancelResponse(id)}catch{}};
  const poll=()=>{
   if(Date.now()>=deadline){cancel();reject(Error('服务器连接超时，请重试。'));return}
   try{
    const value=bridge.takeResponse(id);
    if(value){
     const r=JSON.parse(value);
     if(!r.status)reject(Error(r.error||'服务器连接失败。'));else resolve({status:r.status,text:r.text});
     return;
    }
   }catch{cancel();reject(Error('无法读取安卓网络响应。'));return}
   setTimeout(poll,pollMs);
  };
  try{if(!bridge.request(id,path,data===undefined?'GET':'POST',secret||'',data===undefined?'':JSON.stringify(data),String(route)))throw Error();poll()}
  catch{cancel();reject(Error('无法启动网络请求。'))}
 });
}
// Only these two verified TLS domains, both serving the same project, may receive credentials.
const ROUTE_KEY='kuakua.api-route.v1';
let preferredRoute=0,routeReady=false;
try{if(localStorage.getItem(ROUTE_KEY)==='1')preferredRoute=1}catch{}
function chooseRoute(route){preferredRoute=route;routeReady=true;try{localStorage.setItem(ROUTE_KEY,String(route))}catch{}}
async function requestOnce(path,data,secret,route,timeoutMs){
 if(native&&window.KuakuaTransport&&typeof window.KuakuaTransport.takeResponse==='function'){
  return nativeRequest(window.KuakuaTransport,path,data,secret,timeoutMs,100,route);
 }
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
 try{const r=await fetch(origins[route]+'/api/'+path+'?forceFunctionRegion=ap-northeast-1',{method:data===undefined?'GET':'POST',headers:{...(secret?{Authorization:'Bearer '+secret}:{}),...(data===undefined?{}:{'Content-Type':'application/json'})},body:data===undefined?undefined:JSON.stringify(data),credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal});return {status:r.status,text:await r.text()}}catch(e){throw Error(e.name==='AbortError'?'服务器连接超时，请重试。':'无法连接夸夸服务器。')}finally{clearTimeout(timer)}
}
async function readViaAvailableRoute(path,secret){
 const first=preferredRoute;
 for(const route of [first,1-first]){
  try{
   const r=await requestOnce(path,undefined,secret,route,route===first?10000:22000);
   // A valid application response is not a network failure. Never retry an authorization rejection.
   if(r.status>=500||r.status===408)throw Error('服务器暂时不可用。');
   JSON.parse(r.text);
   if(r.status>=200&&r.status<300)chooseRoute(route);
   return r;
  }catch(e){routeReady=false;if(route!==first)throw Error('两个服务器入口都连接失败，请稍后重试。')}
 }
}
async function requestApi(path,data,secret){
 if(data===undefined)return readViaAvailableRoute(path,path==='health'?'':secret);
 // Establish a working route before sending a write if none has been confirmed.
 if(!routeReady){const r=await readViaAvailableRoute('health','');if(r.status!==200||!JSON.parse(r.text).ok)throw Error('服务器暂时不可用，操作尚未发送。')}
 const route=preferredRoute;
 try{
  const r=await requestOnce(path,data,secret,route,28000);
  // A lost write response can be ambiguous: never resend automatically.
  if(r.status>=500||r.status===408)throw Error('write result unknown');
  JSON.parse(r.text);
  return r;
 }catch(e){
  preferredRoute=1-route;routeReady=false;
  throw Error(path==='register'?'注册结果暂未确认，请用原邀请码重试。':'操作结果暂未确认，请先刷新核对，避免重复发送。');
 }
}
async function api(path,data){
 const secret=token;
 let res=await requestApi(path,data,secret);
 let out;try{out=JSON.parse(res.text)}catch{throw Error('服务器返回数据异常，请稍后重试。')}
 if(res.status<200||res.status>=300){if(res.status===401&&out.error==='账号已退出或停用。'&&path!=='register'&&!path.startsWith('admin/')){remember('');s=null;render(true)}throw Error(out.error||'操作未完成，请重试。')}return out;
}
let stateFetch=null,stateFetchedAt=0;
async function refresh(force=false){
 if(!token)return;
 // Coalesce navigation/visibility/manual refreshes into one actual network request.
 if(stateFetch)return stateFetch;
 if(!force&&s&&Date.now()-stateFetchedAt<15000)return s;
 const who=token;
 const task=api('state').then(v=>{
   if(!v.posts||!v.replies)throw Error('返回数据异常。');
   if(token===who){s=v;stateFetchedAt=Date.now()}
   return v;
 });
 stateFetch=task;
 try{return await task}finally{if(stateFetch===task)stateFetch=null}
}
function head(label,back=false){return '<header>'+(back?ib('返回','back','','back')+'<h1 class="header-center">'+esc(label)+'</h1><span class="spacer"></span>':'<h1>'+esc(label)+'</h1>'+ib('收到的夸奖','inbox','','bell'))+'</header>'}
function nav(pg){return '<nav class="bottom" aria-label="主要导航">'+[['feed','夸别人','heart'],['post','发帖','plus'],['mine','我的','person']].map(([p,l,i])=>'<button class="tab '+(pg===p?'active':'')+'" data-action="nav" data-id="'+p+'" '+(pg===p?'aria-current="page"':'')+'><span class="iconwrap">'+icon(i)+'</span>'+l+'</button>').join('')+'</nav>'}
function banner(){return '<div class="testing"><span>联网内测 · 真人匿名交流</span><div class="test-actions">'+(installed?'':btn('安装','install','',''))+btn('刷新','refresh','','')+'</div></div>'}
function join(){
 return '<header><h1>夸夸</h1></header><main><div style="margin:25px 0"><h2>用邀请码加入</h2><p class="note" style="margin-top:10px">不需要手机号、邮箱或真实姓名。加入后会生成本机匿名账号，可以与其他受邀用户互相夸奖。</p></div><form id="join-form"><label for="invite" class="note">内测邀请码</label><input id="invite" class="invite" placeholder="KK-……" value="'+esc(pending?.code||fromLink)+'" autocomplete="off" maxlength="23" required><div class="notice"><p class="note">苹果用户建议先用 Safari 的分享菜单选择「添加到主屏幕」，再从主屏幕打开夸夸注册。本版暂不支持账号恢复，换手机或清空网站数据可能丢失账号。</p><p class="note" style="margin-top:7px">我们不允许骚扰、嘲讽、联系方式或个人隐私信息。举报由内测运营者处理。</p></div><p id="form-error" class="error" hidden></p><button class="primary" type="submit">加入夸夸</button></form><p class="note" style="margin-top:25px">只是想体验？'+(native?'联网版需要邀请码。':'联网版需要邀请码。')+'</p><div class="settings">'+btn(networkTesting?'正在检测…':'连接测试','network-test','','')+(wallBridge?btn('自定义壁纸','wallpaper','',''):'')+'</div><p id="connection-status" role="status" class="note">'+esc(connectionStatus)+'</p></main>';
}
function postCard(p){return '<article class="card"><div class="meta"><span>匿名 · '+fmt(p.created)+'</span>'+ib('帖子操作','post-more',p.id,'more')+'</div><button class="post-open" data-action="detail" data-id="'+esc(p.id)+'"><p class="bodytext">'+esc(p.body)+'</p></button><div class="actions">'+(mine(p)?btn('查看帖子','detail',p.id):btn('夸 TA','compose',p.id,'linkbtn','heart'))+btn('查看夸奖','detail',p.id,'linkbtn quiet')+'</div></article>'}
function praiseCard(r,showSource=false){
 let p=getPost(r.postId);
 return '<article class="reply-card"><div class="meta"><span>匿名夸奖 · '+fmt(r.created)+'</span>'+(r.visibility==='private'?'<span class="example">仅 TA 可见</span>':'')+ib('夸奖操作','reply-more',r.id,'more')+'</div><p class="bodytext">'+esc(r.body)+'</p>'+(showSource?'<div class="source"><button class="snippet post-open" data-action="detail" data-id="'+esc(r.postId)+'">来自帖子：'+esc(p?.body||'原帖不可见')+'</button>'+(mine(p||{})&&!r.hidden?ib(marked(r.id)?'取消收藏':'收藏','favorite',r.id,'bookmark','icon-btn '+(marked(r.id)?'saved':'')):'')+'</div>':mine(p||{})&&!r.hidden?ib(marked(r.id)?'取消收藏':'收藏','favorite',r.id,'bookmark','icon-btn '+(marked(r.id)?'saved':'')):'')+'</article>';
}
function feed(){let posts=s.feedIds.map(getPost).filter(Boolean);return head('夸夸')+'<main>'+banner()+'<h2>全部帖子</h2>'+(posts.length?posts.map(postCard).join(''):empty('还没有其他人的帖子','叫一位受邀朋友来分享，或者先发自己的第一条帖子。'))+'</main>'+nav('feed')}
function post(){return head('发帖')+'<main>'+banner()+'<form id="post-form"><h2>想和大家分享什么？</h2><div class="fieldwrap"><label for="post-body" class="note">你的分享</label><textarea id="post-body" class="field" maxlength="500" placeholder="可以是一件小事、一个进步，或者今天想说的话。">'+esc(postDraft)+'</textarea><div class="counter"><span id="counter">'+[...postDraft].length+'</span> / 500</div></div><div class="notice"><strong>'+icon('person')+'匿名发布</strong><p class="note">所有获邀用户都可能看到你的帖子。不要填写可识别身份的信息。</p></div><p id="form-error" class="error" hidden></p><button id="submit" class="primary" type="submit" '+(!postDraft.trim()?'disabled':'')+'>发布</button></form></main>'+nav('post')}
function my(){let tabs=[['received','收到的夸奖'],['favorites','收藏'],['posts','我的帖子'],['sent','送出的夸奖']];let items=tab==='received'?received():tab==='favorites'?saved():tab==='posts'?s.posts.filter(mine):s.replies.filter(r=>r.author==='me');
 return head('我的')+'<main>'+banner()+'<div class="subtabs" role="tablist">'+tabs.map(([k,l])=>'<button role="tab" aria-selected="'+(tab===k)+'" class="'+(tab===k?'selected':'')+'" data-action="my-tab" data-id="'+k+'">'+l+'</button>').join('')+'</div>'+(items.length?items.map(x=>tab==='posts'?postCard(x):praiseCard(x,true)).join(''):empty('这里暂时还没有内容','真实的夸奖会慢慢出现在这里。'))+'<div class="settings">'+btn('邀请朋友','invites','','')+(wallBridge?btn('自定义壁纸','wallpaper','',''):'')+btn('管理隐藏的夸奖','hidden','','')+btn('管理屏蔽','blocks','','')+btn('举报记录','reports','','')+btn('删除我的匿名账号','delete-account','','danger')+'</div></main>'+nav('mine')}
function invitePage(){
 const i=s.invitations||{enabled:false,quota:0,remaining:0,links:[]};
 return head('邀请朋友',true)+'<main><div class="notice"><h2>剩余邀请名额：'+i.remaining+' / '+i.quota+'</h2><p class="note">每个邀请码只能邀请一人，14 天内有效。未使用的邀请码撤销或到期后，名额会归还。不公开邀请关系。</p></div>'+(i.enabled&&i.remaining?btn('生成邀请码','invite-create','','primary'):'<p class="note">'+(i.enabled?'暂无邀请名额。':'管理员暂时关闭了用户邀请。')+'</p>')+(lastInvite?'<div class="card"><p class="note">把网页链接或邀请码发给朋友。邀请码只在本次生成后显示。</p><label class="note" for="share-link">邀请码</label><input id="share-link" class="invite" readonly value="'+esc(lastInvite)+'">'+btn('复制邀请码','invite-copy','','secondary')+btn('复制邀请链接','invite-link','','secondary')+'</div>':'')+'<h2 class="sect">未使用的邀请</h2>'+((i.links||[]).map(x=>'<div class="card"><p class="note">'+new Date(x.expires).toLocaleDateString('zh-CN')+' 到期</p>'+btn('撤销邀请','invite-revoke',x.id,'secondary')+'</div>').join('')||'<p class="note">暂无未使用的邀请。</p>')+'</main>';
}
function detail(){let p=getPost(pid);if(!p)return head('帖子',true)+'<main>'+empty('帖子已不可见','可能已删除、隐藏或被屏蔽。')+'</main>';let replies=s.replies.filter(r=>r.postId===p.id&&!r.hidden).sort((a,b)=>a.created-b.created);
 return head('帖子',true)+'<main><article class="card"><div class="meta"><span>匿名 · '+fmt(p.created)+'</span>'+ib('帖子操作','post-more',p.id,'more')+'</div><p class="bodytext">'+esc(p.body)+'</p>'+(mine(p)?'':btn('夸 TA','compose',p.id,'primary','heart'))+'</article><h2 class="sect">夸奖</h2><p class="note">公开夸奖对获邀用户可见，私密夸奖仅发帖者与发送者可见。</p>'+(replies.length?replies.map(r=>praiseCard(r)).join(''):empty('还没有可见的夸奖','如果愿意，认真回应对方吧。'))+'</main>'}
function compose(){let p=getPost(pid);if(!p||mine(p))return head('写夸奖',true)+'<main>'+empty('无法回应','请返回帖子列表。')+'</main>';return head('写夸奖',true)+'<main><h3 class="note">对方的帖子</h3><div class="reply-source"><div class="meta">匿名 · '+fmt(p.created)+'</div><p class="bodytext">'+esc(p.body)+'</p></div><form id="praise-form"><h2>你想对 TA 说什么？</h2><div class="fieldwrap"><label class="note" for="praise-body">写下真诚的夸奖</label><textarea id="praise-body" class="field small" maxlength="200" placeholder="说说你具体欣赏其中哪一点……">'+esc(draft)+'</textarea><div class="counter"><span id="counter">'+[...draft].length+'</span> / 200</div></div><div class="seg" role="group" aria-label="可见范围">'+['public','private'].map((v,i)=>'<button type="button" data-action="visibility" data-id="'+v+'" aria-pressed="'+(visibility===v)+'" class="'+(visibility===v?'selected':'')+'">'+(i?'仅 TA 可见':'公开夸奖')+'</button>').join('')+'</div><p class="note" style="margin-top:10px">'+(visibility==='public'?'匿名送出，获邀用户也能看到。':'匿名送出，仅你和发帖者能看到。')+'</p><p id="form-error" class="error" hidden></p><button id="submit" class="primary" type="submit" '+(!draft.trim()?'disabled':'')+'>送出夸奖</button></form></main>'}
function render(top=false){let pos=window.scrollY;app.innerHTML=page==='wallpaper'?wallpaperPage():!token?join():!s?head('夸夸')+'<main>'+empty('正在连接夸夸','如果无法连接，请点下方重新加载。')+btn('重新连接','refresh','','primary')+'</main>':page==='feed'?feed():page==='post'?post():page==='mine'?my():page==='detail'?detail():page==='invites'?invitePage():compose();window.scrollTo(0,top?0:pos)}
function go(p){page=p;dialog.open&&dialog.close();render(true)}
async function loadState(top=false,force=false){
 if(busy&&s&&!force)return;
 try{await refresh(force);if(!['post','compose','admin','wallpaper'].includes(page))render(top)}
 catch(e){if(!['post','compose','admin','wallpaper'].includes(page))render(top);flash(e.message)}
}
async function mutate(path,data){
 if(busy)throw Error('请等待上一次操作。');busy=true;
 try{
  const result=await api(path,data);
  // A successful write must not be reported as failed merely because its follow-up read timed out.
  stateFetchedAt=0;
  if(stateFetch)await stateFetch.catch(()=>{});
  try{await refresh(true)}catch{flash('操作已完成，列表刷新稍后重试。')}
  return result;
 }finally{busy=false}
}
let options={};
function menu(title,items,desc=''){if(dialog.open)dialog.close();options=Object.fromEntries(items.map((item,i)=>[String(i),item.fn]));dialog.innerHTML='<div class="row"><h2 id="dialog-title">'+esc(title)+'</h2>'+ib('关闭','close','','close')+'</div>'+(desc?'<p class="opt-note">'+esc(desc)+'</p>':'')+items.map((x,i)=>'<button type="button" class="option '+(x.danger?'danger':'')+'" data-action="option" data-id="'+i+'">'+esc(x.label)+'</button>').join('');dialog.showModal()}
function confirm(title,desc,fn){menu(title,[{label:'确认',danger:true,fn},{label:'取消',fn:()=>{}}],desc)}
function report(type,i){menu('举报内容',['恶意嘲讽或骚扰','泄露个人信息','广告或垃圾信息','其他不合适的内容'].map(reason=>({label:reason,fn:async()=>{await mutate('report',{type,id:i,reason});render();flash('举报已提交给内测审核。')}})),'举报仅管理员可查看。')}
function block(type,i){confirm('屏蔽匿名用户？','屏蔽后双方不会看到彼此的帖子和夸奖。',async()=>{await mutate('block',{type,id:i});go('feed');flash('已屏蔽。')})}
function postMore(i){let p=getPost(i);if(!p)return;menu('帖子操作',mine(p)?[{label:'删除帖子',danger:true,fn:()=>confirm('删除帖子？','帖子和收到的夸奖都会被删除，无法恢复。',async()=>{await mutate('delete-post',{id:i});go('mine');flash('已删除。')})}]:[{label:'举报',fn:()=>report('post',i)},{label:'屏蔽匿名用户',danger:true,fn:()=>block('post',i)}])}
function replyMore(i){let r=s.replies.find(x=>x.id===i);if(!r)return;let p=getPost(r.postId),items=[];
 if(r.author==='me')items.push({label:'撤回夸奖',danger:true,fn:()=>confirm('撤回夸奖？','对方及其他人将不再看到这条内容。',async()=>{await mutate('delete-praise',{id:i});render();flash('已撤回。')})});
 if(mine(p||{})&&!r.hidden)items.push({label:'隐藏这条夸奖',fn:async()=>{await mutate('hide',{id:i,hidden:true});render();flash('已隐藏。')}});
 if(r.author!=='me')items.push({label:'举报',fn:()=>report('praise',i)},{label:'屏蔽匿名用户',danger:true,fn:()=>block('praise',i)});
 menu('夸奖操作',items);
}
function settings(k){
 if(k==='hidden'){let items=s.replies.filter(r=>r.hidden&&mine(getPost(r.postId)||{}));menu('隐藏的夸奖',items.map(r=>({label:'恢复：'+r.body.slice(0,42),fn:async()=>{await mutate('hide',{id:r.id,hidden:false});render();flash('已恢复。')}})),items.length?'选择要恢复的内容。':'暂无隐藏的夸奖。')}
 else if(k==='blocks'){menu('管理屏蔽',s.blocks.map((b,i)=>({label:'解除屏蔽：匿名用户 '+(i+1),fn:async()=>{await mutate('unblock',{id:b.target});render();flash('已解除。')}})),s.blocks.length?'选择要解除的屏蔽。':'暂无屏蔽。')}
 else{menu('举报记录',s.reports.map(r=>({label:fmt(r.created)+' · '+r.reason+' · '+(r.status==='open'?'待处理':r.status==='removed'?'已处理':'已审核'),fn:()=>{}})),s.reports.length?'举报仅管理员可见。':'暂无举报。')}
}
async function install(){if(installed){flash('当前已在独立应用窗口。');return}if(prompt){const p=prompt;prompt=null;try{await p.prompt();return}catch{}}menu('安装夸夸',[],'安卓 Chrome、Windows Chrome/Edge 使用浏览器安装菜单；iPhone Safari 使用分享 → 添加到主屏幕。')}
app.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,i=b.dataset.id;try{
 if(a==='wallpaper'){syncWallpaper();go('wallpaper');if(wallState.busy)watchWallpaper();return}
 if(a==='wall-choose'){if(wallBridge?.choose()){syncWallpaper();render();watchWallpaper()}else flash('请稍等，正在处理上一张图片。');return}
 if(a==='wall-clear'){if(wallBridge?.clear()){setWallStrength(24);syncWallpaper();render();flash('已恢复默认背景。')}else flash('请等图片处理完成。');return}
 if(a==='back'&&page==='wallpaper'){go(token&&s?'mine':'feed');return}
 if(a==='network-test'){
  if(networkTesting)return;networkTesting=true;b.disabled=true;b.textContent='正在检测…';
  const msg=t=>{connectionStatus=t;const node=document.getElementById('connection-status');if(node)node.textContent=t};
  msg('正在连接服务器，请稍等…');
  try{const r=await api('health');msg(r.ok?(preferredRoute===1?'连接成功：已使用备用入口。':'连接成功：服务器在线。'):'服务器状态异常。')}
  catch(err){msg(err.message)}
  finally{networkTesting=false;if(b.isConnected){b.disabled=false;b.textContent='连接测试'}}return
 }
 if(a==='refresh'){if(stateFetch){flash('正在刷新，请稍等。');return}b.disabled=true;b.textContent='刷新中…';try{await loadState(false,true)}finally{if(b.isConnected){b.disabled=false;b.textContent='刷新'}}return}
 if(a==='install'){await install();return}
 if(!s)return;
 if(a==='nav'){if(i==='mine')tab='received';go(i);if(i==='feed'||i==='mine')await loadState();}
 else if(a==='inbox'){tab='received';go('mine');await loadState()}
 else if(a==='my-tab'){tab=i;render()}
 else if(a==='detail'){pid=i;backTo=page==='mine'?'mine':'feed';go('detail')}
 else if(a==='compose'){pid=i;composeBack=page==='detail'?'detail':'feed';draft='';visibility='public';go('compose')}
 else if(a==='back'){if(page==='invites'){lastInvite='';go('mine')}else go(page==='compose'?composeBack:backTo)}
 else if(a==='invites'){lastInvite='';go('invites');await loadState(false,true)}
 else if(a==='invite-create'){if(!s.invitations?.enabled||!s.invitations?.remaining){flash('没有可用的邀请名额。');return}let r=await mutate('invite-create',{});lastInvite=r.code;render()}
 else if(a==='invite-link'){const link=new URL('./',location.href);link.hash='invite='+lastInvite;try{await navigator.clipboard.writeText(link.href);flash('邀请链接已复制。')}catch{window.prompt('复制邀请链接',link.href)}}
 else if(a==='invite-copy'){let field=document.querySelector('#share-link');try{await navigator.clipboard.writeText(field.value);flash('邀请码已复制。')}catch{field.focus();field.select();flash('请长按或使用系统菜单复制邀请码。')}}
 else if(a==='invite-revoke'){confirm('撤销邀请？','未使用的邀请码将失效，名额会归还。',async()=>{await mutate('invite-revoke',{id:i});lastInvite='';render();flash('已撤销。')})}
 else if(a==='visibility'){visibility=i;render()}
 else if(a==='post-more')postMore(i);
 else if(a==='reply-more')replyMore(i);
 else if(a==='favorite'){let r=await mutate('favorite',{id:i});render();flash(r.saved?'已收藏。':'已取消收藏。')}
 else if(['hidden','blocks','reports'].includes(a))settings(a);
 else if(a==='delete-account')confirm('删除匿名账号？','会清除你发布的帖子、收到和送出的夸奖，以及收藏。无法恢复。',async()=>{await api('delete-account',{confirm:'DELETE'});remember('');s=null;page='feed';render(true);flash('账号已删除。')});
}catch(err){flash(err.message)}});
dialog.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='close'){dialog.close();return}if(b.dataset.action==='option'){const fn=options[b.dataset.id];dialog.close();try{await fn?.()}catch(err){flash(err.message)}}});
app.addEventListener('input',e=>{const t=e.target;if(t.id==='wall-strength'){setWallStrength(t.value);return}if(t.id==='post-body')postDraft=t.value;else if(t.id==='praise-body')draft=t.value;else return;document.querySelector('#counter').textContent=[...t.value].length;document.querySelector('#submit').disabled=!t.value.trim();document.querySelector('#form-error').hidden=true});
app.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;const submit=e.target.querySelector('[type=submit]');let oldLabel=submit?.textContent;if(submit){submit.disabled=true;if(e.target.id==='join-form')submit.textContent='正在加入…'}try{
 if(e.target.id==='join-form'){busy=true;let result;try{const attempt=registrationAttempt(document.querySelector('#invite').value.trim().toUpperCase());result=await api('register',{code:attempt.code,clientToken:attempt.token});if(result.token!==attempt.token)throw Error('服务器返回的注册凭据异常，请重新尝试。');remember(result.token);finishRegistration();if(fromLink&&!native)history.replaceState(null,'',location.pathname+location.search);go('feed');await loadState(true);if(s)flash('已加入，欢迎来夸夸。')}finally{busy=false}}
 else if(e.target.id==='post-form'){await mutate('post',{body:postDraft});postDraft='';tab='posts';go('mine');flash('帖子已发布。')}
 else if(e.target.id==='praise-form'){await mutate('praise',{postId:pid,body:draft,visibility});draft='';backTo='feed';go('detail');flash('夸奖已送达。')}
 }catch(err){if(token&&s===null&&page!=='admin')render();error(err.message)}finally{if(submit?.isConnected){submit.disabled=false;submit.textContent=oldLabel}}});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e});
window.addEventListener('appinstalled',()=>{installed=true;prompt=null;render();flash('已安装夸夸。')});
if(!native&&'serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&wallBridge){syncWallpaper();if(page==='wallpaper'){render();if(wallState.busy)watchWallpaper()}}if(!document.hidden&&token&&['feed','mine'].includes(page)&&!busy)loadState()});
syncWallpaper();render(true);if(token)loadState(true);
else if(pending){
 // If the prior request committed but the response was interrupted, recover it using
 // its already-persisted token. No new accounts are created during this read.
 const attempt=pending;busy=true;
 const joinBtn=document.querySelector('#join-form button[type=submit]');if(joinBtn){joinBtn.disabled=true;joinBtn.textContent='检查上次注册…'}
 requestApi('state',undefined,attempt.token).then(async r=>{
  if(r.status!==200)return;
  const v=JSON.parse(r.text);
  if(pending===attempt&&v.posts&&v.replies){remember(attempt.token);finishRegistration();s=v;stateFetchedAt=Date.now();go('feed');flash('已恢复上次注册。')}
 }).catch(()=>{}).finally(()=>{busy=false;if(joinBtn?.isConnected){joinBtn.disabled=false;joinBtn.textContent='加入夸夸'}});
}

