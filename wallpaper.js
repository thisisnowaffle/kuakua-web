// Browser-local image picker. This module has no network calls.
export function createWebWallpaper(){
 const key='kuakua.pwa.wallpaper.jpeg.v1';
 let source='',busy=false,error='',revision=0;
 try{const v=localStorage.getItem(key)||'';if(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)&&v.length<=1100000)source=v}catch{}
 const state=()=>JSON.stringify({hasImage:!!source,busy,revision,error,source});
 function choose(){
  if(busy)return false;busy=true;error='';
  const input=document.createElement('input');input.type='file';input.accept='image/*';
  input.setAttribute('aria-label','选择壁纸图片');Object.assign(input.style,{position:'fixed',width:'1px',height:'1px',opacity:'0',left:'-2px',top:'0'});
  document.body.appendChild(input);
  let processing=false,done=false;
  function end(msg=''){if(done)return;done=true;error=msg;busy=false;input.remove();window.removeEventListener('focus',recheck)}
  function recheck(){setTimeout(()=>{if(!processing&&!input.files?.length)end()},800)}
  input.addEventListener('cancel',()=>end(),{once:true});
  input.addEventListener('change',async()=>{
   const file=input.files?.[0];if(!file){end();return}processing=true;
   if(file.size>25*1024*1024){end('图片太大，请选择小一点的图片。');return}
   let url;
   try{
    url=URL.createObjectURL(file);const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=reject;img.src=url});
    if(!img.naturalWidth||!img.naturalHeight)throw Error();
    const ratio=Math.min(1,1280/Math.max(img.naturalWidth,img.naturalHeight));const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(img.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=canvas.getContext('2d');ctx.fillStyle='#faf8f4';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
    let data=canvas.toDataURL('image/jpeg',.78);if(data.length>1100000)data=canvas.toDataURL('image/jpeg',.55);
    if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(data)||data.length>1100000)throw Error();
    localStorage.setItem(key,data);source=data;revision++;end();
   }catch{end('无法保存这张图片，请换一张或检查浏览器存储。')}finally{if(url)URL.revokeObjectURL(url)}
  },{once:true});
  window.addEventListener('focus',recheck);try{input.click()}catch{end('无法打开相册。')};return true;
 }
 return {status:state,choose,clear(){if(busy)return false;try{localStorage.removeItem(key);source='';revision++;error='';return true}catch{error='无法恢复默认背景。';return false}}};
}
