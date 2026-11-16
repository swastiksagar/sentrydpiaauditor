/**
 * The collector runs *inside* the signed-in application's own page, where the
 * browser allows it to read the app's pages with the live session. It returns a
 * bundle to this app either by postMessage (when opened from here) or through
 * the clipboard.
 */

export const BUNDLE_MESSAGE = "sentry-dpia-bundle";

export type CollectedPage = { url: string; title: string; text: string; signals: string };
export type CollectedBundle = { v: 1; site: string; pages: CollectedPage[] };

export function buildCollectorSource(depth: number) {
  const limit = Math.max(1, Math.min(500, Math.floor(depth) || 500));

  return `(async function(){
  var LIMIT=${limit};
  var PRIORITY=["privacy","policy","terms","cookie","security","data","gdpr","legal","about","trust","dpa","employee","staff","payroll","salary","leave","attendance","timesheet","lead","contact","customer","deal","pipeline","profile","account","user","admin","settings","dashboard","portal","report"];
  function strip(h){return h.replace(/<script[\\s\\S]*?<\\/script>/gi," ").replace(/<style[\\s\\S]*?<\\/style>/gi," ").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/\\s+/g," ").trim();}
  function signals(doc){
    var out=[],f=[],l=[],t=[],h=[];
    doc.querySelectorAll('input,select,textarea,[role="textbox"],[role="combobox"],[role="searchbox"],[role="spinbutton"],[role="listbox"]').forEach(function(e){var ty=(e.getAttribute("type")||"").toLowerCase();if(ty==="hidden"||ty==="submit"||ty==="button")return;var n=e.getAttribute("name")||e.getAttribute("id")||e.getAttribute("data-field")||e.getAttribute("placeholder")||e.getAttribute("aria-label");if(n&&n.length<80&&f.indexOf(n)<0)f.push(n);});
    doc.querySelectorAll('label,.oxd-label,.ant-form-item-label,.MuiFormLabel-root,.form-label').forEach(function(e){var v=(e.textContent||"").trim();if(v&&v.length<80&&l.indexOf(v)<0)l.push(v);});
    doc.querySelectorAll('th,[role="columnheader"],.oxd-table-header-cell,.ag-header-cell-text,.MuiDataGrid-columnHeaderTitle,.ant-table-cell').forEach(function(e){var v=(e.textContent||"").trim();if(v&&v.length<80&&t.indexOf(v)<0)t.push(v);});
    doc.querySelectorAll("h1,h2,h3,h4").forEach(function(e){var v=(e.textContent||"").trim();if(v&&v.length<120&&h.indexOf(v)<0)h.push(v);});
    if(h.length)out.push("Headings: "+h.slice(0,40).join(" | "));
    if(f.length)out.push("Form fields: "+f.slice(0,60).join(" | "));
    if(l.length)out.push("Field labels: "+l.slice(0,60).join(" | "));
    if(t.length)out.push("Table columns: "+t.slice(0,60).join(" | "));
    return out.join("\\n");
  }
  function links(doc,base){
    var seen=[],scored=[];
    doc.querySelectorAll('a[href],[role="tab"],button[data-tab],[data-route],[data-url],[data-href],[routerlink],[to],.oxd-main-menu a,.sidebar a,nav a,.nav-tabs a').forEach(function(a){
      var raw=a.getAttribute("href")||a.getAttribute("data-url")||a.getAttribute("data-href")||a.getAttribute("data-route")||a.getAttribute("to")||a.getAttribute("routerlink");
      if(!raw)return;
      var u;try{u=new URL(raw,base);}catch(e){return;}
      if(u.origin!==location.origin)return;
      if(!/^https?:$/.test(u.protocol))return;
      if(/\\.(png|jpe?g|gif|svg|webp|ico|css|js|zip|mp4|woff2?|pdf)$/i.test(u.pathname))return;
      if(/(logout|signout|sign-out|log-out|delete|destroy)/i.test(u.pathname))return;
      if(!u.hash.startsWith("#/")&&!u.hash.startsWith("#!/"))u.hash="";
      var s=u.toString();if(seen.indexOf(s)>=0)return;seen.push(s);
      var low=s.toLowerCase(),score=0;
      for(var i=0;i<PRIORITY.length;i++){if(low.indexOf(PRIORITY[i])>=0)score+=PRIORITY.length-i;}
      scored.push([s,score]);
    });
    scored.sort(function(a,b){return b[1]-a[1];});
    return scored.map(function(x){return x[0];});
  }
  function sameOrigin(p){try{var u=new URL(p,location.href);if(u.origin!==location.origin)return "";if(/\\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|map|json|woff2?)$/i.test(u.pathname))return "";if(/^\\/(assets|static|_next|@vite|@fs|api)\\b/i.test(u.pathname))return "";if(/(logout|signout|sign-out|log-out|delete|destroy)/i.test(u.pathname))return "";if(!u.hash.startsWith("#/")&&!u.hash.startsWith("#!/"))u.hash="";return u.toString();}catch(e){return "";}}
  async function discover(){
    var out=[],i,m;
    var texts=[];
    try{var r=await fetch("/robots.txt",{credentials:"include"});if(r.ok)texts.push(await r.text());}catch(e){}
    var maps=["/sitemap.xml"];
    for(i=0;i<texts.length;i++){var rm=texts[i].match(/sitemap:\\s*(\\S+)/gi)||[];for(m=0;m<rm.length;m++)maps.push(rm[m].split(/\\s+/)[1]);}
    for(i=0;i<maps.length&&i<3;i++){
      try{var s=await fetch(maps[i],{credentials:"include"});if(!s.ok)continue;var xml=await s.text();var locs=xml.match(/<loc>[^<]+<\\/loc>/gi)||[];for(m=0;m<locs.length;m++){var u=sameOrigin(locs[m].replace(/<\\/?loc>/gi,"").trim());if(u&&out.indexOf(u)<0)out.push(u);}}catch(e){}
    }
    var scripts=document.querySelectorAll("script[src]");
    for(i=0;i<scripts.length&&i<6;i++){
      try{var sr=new URL(scripts[i].getAttribute("src"),location.href);if(sr.origin!==location.origin)continue;var cr=await fetch(sr.toString(),{credentials:"include"});if(!cr.ok)continue;var code=(await cr.text()).slice(0,1500000);var lit=code.match(/["'\`]\\/[a-z0-9][a-z0-9\\-_\\/]{1,50}["'\`]/gi)||[];for(m=0;m<lit.length;m++){var lu=sameOrigin(lit[m].slice(1,-1));if(lu&&out.indexOf(lu)<0)out.push(lu);}}catch(e){}
    }
    return out;
  }
  var start=location.href;
  var queue=[start],done=[],pages=[];
  var first=signals(document);
  pages.push({url:start,title:document.title||start,text:strip(document.body?document.body.innerHTML:""),signals:first});
  done.push(start);

  // Scan in-page interactive tab buttons directly in the live session
  try {
    var tabBtns = document.querySelectorAll('[role="tab"],.oxd-topbar-body-nav-tab,.ant-tabs-tab,.MuiTab-root,.nav-tabs button,.nav-tabs a,button[data-tab]');
    for(var tb=0;tb<tabBtns.length&&tb<15;tb++){
      var tEl=tabBtns[tb];
      var tName=(tEl.textContent||"").trim();
      if(tName&&tName.length<60){
        try {
          tEl.click();
          await new Promise(function(res){setTimeout(res,450);});
          var tUrl=location.origin+location.pathname+(location.hash?location.hash+"/":"#tab=")+encodeURIComponent(tName);
          if(done.indexOf(tUrl)<0){
            done.push(tUrl);
            pages.push({
              url:tUrl,
              title:(document.title||start)+" — [Tab: "+tName+"]",
              text:strip(document.body?document.body.innerHTML:""),
              signals:signals(document)
            });
          }
        }catch(e){}
      }
    }
  }catch(e){}

  var next=links(document,start);
  for(var i=0;i<next.length;i++){if(queue.indexOf(next[i])<0)queue.push(next[i]);}
  if(LIMIT>1){var extra=await discover();for(var e2=0;e2<extra.length;e2++){if(queue.indexOf(extra[e2])<0)queue.push(extra[e2]);}}

  for(var q=0;q<queue.length&&pages.length<LIMIT;q++){
    var url=queue[q];
    if(done.indexOf(url)>=0)continue;
    done.push(url);
    try{
      var res=await fetch(url,{credentials:"include"});
      if(!res.ok)continue;
      var html=await res.text();
      var doc=new DOMParser().parseFromString(html,"text/html");
      pages.push({url:url,title:doc.title||url,text:strip(doc.body?doc.body.innerHTML:""),signals:signals(doc)});
      var more=links(doc,url);
      for(var m=0;m<more.length;m++){if(queue.indexOf(more[m])<0)queue.push(more[m]);}
    }catch(e){}
  }
  var bundle={v:1,site:location.host,pages:pages};
  var json=JSON.stringify(bundle);
  try{if(window.opener)window.opener.postMessage({type:"${BUNDLE_MESSAGE}",bundle:bundle},"*");}catch(e){}
  var copied=false;
  try{await navigator.clipboard.writeText(json);copied=true;}catch(e){}
  if(!copied){try{var ta=document.createElement("textarea");ta.value=json;document.body.appendChild(ta);ta.select();document.execCommand("copy");ta.remove();copied=true;}catch(e){}}
  alert("Sentry DPIA collected "+pages.length+" page(s)."+(copied?" The result was copied to your clipboard — paste it back into Sentry DPIA.":" Copy failed; keep this window open, Sentry DPIA may already have it."));
})();`;
}

export function buildBookmarklet(depth: number) {
  return `javascript:${encodeURIComponent(buildCollectorSource(depth))}`;
}
