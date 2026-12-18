import {esc} from './core.js'
// Raw HTML is never parsed. Emit only fixed tags, escaped text and untrusted-mode KaTeX.
function math(tex,displayMode=false){
 if(!globalThis.katex||tex.length>4000)return esc(tex)
 try{return globalThis.katex.renderToString(tex,{trust:false,strict:'error',throwOnError:true,displayMode,maxSize:12,maxExpand:500})}
 catch{return '<code>'+esc(tex)+'</code>'}
}
function inline(s){
 const pattern=/\x60([^\x60]+)\x60|\$([^$\n]+)\$|\\\((.+?)\\\)|\*\*(.+?)\*\*|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/gi
 let out='',i=0
 for(const m of s.matchAll(pattern)){
   out+=esc(s.slice(i,m.index))
   out+=m[1]?'<code>'+esc(m[1])+'</code>':m[2]||m[3]?math(m[2]||m[3]):m[4]?'<strong>'+esc(m[4])+'</strong>':
   '<a rel="noopener noreferrer" target="_blank" href="'+esc(m[6])+'">'+esc(m[5])+'</a>'
   i=m.index+m[0].length
 }
 return out+esc(s.slice(i))
}
function block(s){
 let list='',out=''
 for(const l of s.split('\n')){
   let h=l.match(/^(#{1,6})\s+(.+)/),li=l.match(/^\s*([-*+]|\d+\.)\s+(.+)/)
   const tag=li?(/\d/.test(li[1])?'ol':'ul'):''
   if(tag!==list){if(list)out+='</'+list+'>';if(tag)out+='<'+tag+'>';list=tag}
   if(li)out+='<li>'+inline(li[2])+'</li>'
   else if(h){let n=Math.min(6,h[1].length+2);out+='<h'+n+'>'+inline(h[2])+'</h'+n+'>'}
   else out+=inline(l)+'\n'
 }
 return out+(list?'</'+list+'>':'')
}
export function markdown(value){
 if(!value)return ''
 const s=String(value), pattern=/\x60{3}[^\n]*\n([\s\S]*?)\x60{3}|\$\$([\s\S]*?)\$\$|\\\[([\s\S]*?)\\\]/g
 let i=0,out=''
 for(const m of s.matchAll(pattern)){
   out+=block(s.slice(i,m.index))
   out+=m[1]!=null?'<pre><code>'+esc(m[1])+'</code></pre>':math(m[2]??m[3],true)
   i=m.index+m[0].length
 }
 return '<div class="prose">'+out+block(s.slice(i))+'</div>'
}
