/* Lierre pixel-art (dither Bayer couleur) sur les bords de l'écran.
   Thème clair uniquement. Pousse quand on découvre la page, défile avec elle,
   les feuilles réagissent à la souris, au doigt et au défilement.
   Aucun autre fichier à modifier : le script crée ses canvas et son CSS tout seul. */
(function(){
if(window.__sideIvy)return;
var P=3;            // taille d'un pixel (px) : 4 sur ordinateur, 3 sur mobile (réglé dans build)
var Z=900;          // z-index : bien sous la navbar (souvent 1000+), au-dessus du contenu
var PI=Math.PI,clamp=function(v,a,b){return Math.max(a,Math.min(b,v))};
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
function mulberry(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
var BAY=(function(){var m=[[0]];for(var n=1;n<=3;n++){var s=m.length,o=[];for(var y=0;y<s*2;y++){o.push([]);for(var x=0;x<s*2;x++){o[y][x]=m[y%s][x%s]*4+[0,2,3,1][(y>=s?2:0)+(x>=s?1:0)]}}m=o}
  var f=new Float32Array(64);for(var y2=0;y2<8;y2++)for(var x2=0;x2<8;x2++)f[y2*8+x2]=(m[y2][x2]+.5)/64;return f})();
var PALC=[[16,50,26],[29,92,42],[47,125,58],[74,154,67],[140,198,106],[185,220,138],[51,36,15],[93,74,44],[58,110,28],[104,150,40],[160,190,70],[24,86,62],[40,120,86],[86,160,118],[244,249,252]];
var LOBES=[[0,1,.55],[.95,.78,.5],[-.95,.78,.5],[1.9,.5,.5],[-1.9,.5,.5]];
function radius(phi){var m=0;for(var i=0;i<LOBES.length;i++){var o=LOBES[i],d=Math.abs(phi-o[0]);if(d>PI)d=2*PI-d;var l=o[1]*(1-d/o[2]);if(l>m)m=l}return .22+.5*m}

function wrap(a){while(a>PI)a-=2*PI;while(a<-PI)a+=2*PI;return a}
var mouse={x:-999,y:-999};
addEventListener('pointermove',function(e){mouse.x=e.clientX;mouse.y=e.clientY});
addEventListener('mouseout',function(e){if(!e.relatedTarget)mouse.x=mouse.y=-999});
addEventListener('touchend',function(){mouse.x=mouse.y=-999});

var root=document.documentElement;
var FORCE=/[?&]ivy=force/.test(location.search);
var isLight=function(){return FORCE||root.classList.contains('theme-light')};
var narrow=function(){return innerWidth<700};

// Largeur réduite 20% (était 140-340, maintenant 112-272)
function sideWidth(){return narrow()?67:clamp(Math.floor((innerWidth-1100)/2)+112,96,272)}

// Détecte navbar et footer-inner pour bornes verticales précises
function getVerticalBounds(){
  var navbar=document.querySelector('header, nav, .navbar, #navbar, [role="banner"]');
  // Cible footer-inner (contenu) pas footer complet, pour arrêter AVANT la barre de copyright
  var footerInner=document.querySelector('.footer-inner, .footer-inner--rich, footer .footer-inner');
  var footer=footerInner||document.querySelector('footer, #footer, [role="contentinfo"]');
  var top=navbar?navbar.getBoundingClientRect().bottom:0;
  var bottom=footer?footer.getBoundingClientRect().top:document.documentElement.scrollHeight;
  return {top:Math.max(0,top), bottom:Math.max(top+200,bottom)};
}

function Ivy(side){
  this.side=side;
  var cv=this.cv=document.createElement('canvas');
  cv.className='side-ivy side-ivy--'+(side==='L'?'left':'right');
  cv.setAttribute('aria-hidden','true');
  document.body.appendChild(cv);
  this.ctx=cv.getContext('2d');
  this.off=document.createElement('canvas');this.octx=this.off.getContext('2d',{willReadFrequently:true});
  this.sm=document.createElement('canvas');this.sctx=this.sm.getContext('2d',{willReadFrequently:true});
  this.groups=PALC.map(function(){return[]});
  this.build();
}
Ivy.prototype.build=function(){
  var dpr=Math.min(devicePixelRatio||1,2);
  P=narrow()?3:5;
  this.cw=Math.floor(sideWidth()/P)*P;this.ch=Math.floor(innerHeight/P)*P;
  this.gw=this.cw/P;this.gh=this.ch/P;
  var cv=this.cv;cv.style.width=this.cw+'px';cv.style.height=this.ch+'px';
  cv.width=this.cw*dpr;cv.height=this.ch*dpr;this.ctx.setTransform(dpr,0,0,dpr,0,0);
  this.off.width=this.cw;this.off.height=this.ch;this.sm.width=this.gw;this.sm.height=this.gh;
  this.gen();
};
Ivy.prototype.gen=function(){
  var R=mulberry(this.side==='L'?7:19),rnd=function(a,b){return a+R()*(b-a)};
  var side=this.side,w=this.cw,small=narrow(),L0=clamp(w*.45,25,115),seg=Math.max(10,Math.round(L0*.3));this.k=clamp(L0/56,.7,2.4);
  var bounds=getVerticalBounds();
  var H=bounds.bottom-bounds.top;this.H=H;this.bounds=bounds;
  // Moins de branches, mais un peu plus fourni sur les tiges principales
  var bp=.35,gh0=120,inward=side==='L'?0:PI,outward=side==='L'?PI:0,maxDepth=small?1:2,self=this;
  this.stems=[];this.leaves=[];this.extras=[];
  function leaf(x,y,ang,L,ud,ry,sl){
    var z=R(),hue=gh0+rnd(-9,9),li=clamp(17+z*22,10,45);
    self.leaves.push({x:x,y:y,th0:ang,L:L,z:z,a:0,v:0,ph:rnd(0,6),ud:ud,ry:ry,sl:sl,
      fill:'hsl('+hue+',48%,'+li+'%)',edge:'hsl('+hue+',50%,'+(li-8)+'%)',vein:'hsl(85,60%,'+(li+38)+'%)'});
  }
  function grow(x,y,ang,len,depth,ry,sl0,back){
    var pts=[{x:x,y:y,sl:sl0}],n=Math.max(3,Math.floor(len/seg)),a=ang,cx=x,cy=y,sl=sl0,ph=rnd(0,6),sd=R()<.5?1:-1,minY=y,maxY=y;
    for(var k=1;k<=n;k++){
      a+=rnd(-.2,.2)+Math.sin(k*.6+ph)*.08;
      if(back&&k>n*.45)a+=wrap(outward-a)*.14;
      if((side==='L'?cx:w-cx)>w-L0*1.05)a+=wrap(outward-a)*.25;
      cx+=Math.cos(a)*seg;cy+=Math.sin(a)*seg;sl+=seg;
      cy=clamp(cy,0,H);
      pts.push({x:cx,y:cy,sl:sl});
      if(cy<minY)minY=cy;if(cy>maxY)maxY=cy;
      // Feilles tous les 3 segments (plus fourni sur tige principale), seuil un peu plus bas
      if(k%3===0&&k<n){
        sd=-sd;var taper=clamp((n-k)/4+.7,.7,1),LL=L0*(1-depth*.08)*taper*rnd(.9,1.1),ang2=a+sd*rnd(.9,1.4);
        if(LL>=L0*.65)leaf(cx,cy,ang2,LL,sd,ry,sl);
      }
      // Branches beaucoup moins fréquentes
      if(depth<maxDepth&&k>=2&&k<n&&R()<bp*.5)
        grow(cx,cy,a+(R()<.5?1:-1)*rnd(.5,1.0),len*rnd(.36,.6),depth+1,ry,sl,R()<.4);
      if(cx<-8||cx>w+8||cy<0||cy>H)break;
    }
    self.stems.push({pts:pts,depth:depth,ry:ry,minY:minY,maxY:maxY});
  }
  var dd=.5;
  for(var ry=0;ry<H;ry+=rnd(1.0,1.5)*(567-253*dd)*(small?1.5:1)){
    dd=clamp((Math.sin((ry+bounds.top)*.0035+(side==='L'?0:2.1))+Math.sin((ry+bounds.top)*.0091+1.3))*.25+.5,0,1);
    bp=(small?.07:.1)+(small?.09:.08)*dd;gh0=rnd(88,156);
    var y0=ry+rnd(-15,15);
    grow(side==='L'?-6:w+6,y0,inward+rnd(-.6,.6),w*(small?1.6:2.0)*(.8+.4*dd),0,y0,0,R()<.5);
  }
  this.leaves.sort(function(p,q){return p.z-q.z});
};
Ivy.prototype.drawLeaf=function(o,lf,s,th){
  var L=lf.L*s;if(L<5)return;
  var co=Math.cos(th),si=Math.sin(th),cx=lf.x+co*L*.3,cy=lf.y+si*L*.3;
  function pt(phi,k){var r=radius(phi)*L*(k||1),lx=Math.cos(phi)*r,ly=Math.sin(phi)*r;return[cx+lx*co-ly*si,cy+lx*si+ly*co]}
  function outline(a0,a1,n){for(var i=0;i<=n;i++){var p=pt(a0+(a1-a0)*i/n);i?o.lineTo(p[0],p[1]):o.moveTo(p[0],p[1])}}
  o.lineJoin='round';
  o.beginPath();outline(-PI,PI,72);o.closePath();o.lineWidth=5;o.strokeStyle='rgb(246,251,255)';o.stroke();
  o.fillStyle=lf.fill;o.fill();
  o.beginPath();outline(0,PI,36);o.closePath();o.fillStyle='rgba(255,255,255,.13)';o.fill();
  o.beginPath();outline(-PI,PI,72);o.closePath();o.lineWidth=1.4;o.strokeStyle=lf.edge;o.stroke();
  o.strokeStyle=lf.vein;o.lineWidth=2.1;o.lineCap='round';o.beginPath();
  var tip=pt(0,.86);o.moveTo(lf.x,lf.y);o.lineTo(tip[0],tip[1]);
  for(var i=1;i<3;i++){var p=pt(LOBES[i][0],.78);o.moveTo(cx,cy);o.lineTo(p[0],p[1])}
  o.stroke();
};

Ivy.prototype.frame=function(now,reach,sy,sv){
  var o=this.octx,cw=this.cw,ch=this.ch,sRow=Math.round(sy/P),syq=sRow*P,i,j,k;
  o.setTransform(1,0,0,1,0,0);o.clearRect(0,0,cw,ch);o.setTransform(1,0,0,1,0,-syq);
  var rect=this.cv.getBoundingClientRect(),mx=mouse.x-rect.left,my=mouse.y-rect.top+syq;
  o.lineCap='round';o.lineJoin='round';
  // Tiges plus fines (WID réduites), feuilles inchangées
  var COL=['#33240f','#43321a','#53401f','#53401f','#53401f'],WID=[3.5,2.5,1.8,1.4,1.2],kw=this.k;
  for(i=0;i<this.stems.length;i++){
    var st=this.stems[i];
    if(st.ry>reach||st.maxY<syq-160||st.minY>syq+ch+160)continue;
    var grown=(reach-st.ry)*2,pts=st.pts;
    o.strokeStyle=COL[st.depth];o.lineWidth=WID[st.depth]*kw;o.beginPath();
    for(j=0;j<pts.length-1;j++){
      var p=pts[j],p2=pts[j+1];
      if(p.sl>=grown)break;
      var f=p2.sl<=grown?1:(grown-p.sl)/(p2.sl-p.sl);
      o.moveTo(p.x,p.y);o.lineTo(p.x+(p2.x-p.x)*f,p.y+(p2.y-p.y)*f);
    }
    o.stroke();
  }
  var Rm=90;
  for(i=0;i<this.leaves.length;i++){
    var lf=this.leaves[i];
    if(lf.ry>reach||lf.y<syq-lf.L*1.3||lf.y>syq+ch+lf.L*1.3)continue;
    var g=clamp(((reach-lf.ry)*2-lf.sl)/70,0,1);if(g<=0)continue;
    var s=g*g*(3-2*g);
    var wind=reduce?0:Math.sin(now*.0012+lf.ph+lf.y*.01)*.025;
    var th0=lf.th0+lf.a,mxl=lf.x+Math.cos(th0)*lf.L*.55*s,myl=lf.y+Math.sin(th0)*lf.L*.55*s;
    var d=Math.hypot(mxl-mx,myl-my);
    if(d<Rm){var cr=Math.cos(th0)*(my-lf.y)-Math.sin(th0)*(mx-lf.x);lf.v-=(cr>0?1:-1)*(1-d/Rm)*.07}
    lf.v+=sv*lf.ud;
    lf.v+=(wind-lf.a)*.08;lf.v*=.82;lf.a=clamp(lf.a+lf.v,-1.3,1.3);
    this.drawLeaf(o,lf,s,lf.th0+lf.a);
  }
  var gw=this.gw,gh=this.gh,sc=this.sctx;
  sc.clearRect(0,0,gw,gh);sc.drawImage(this.off,0,0,cw,ch,0,0,gw,gh);
  var D=sc.getImageData(0,0,gw,gh).data,G=this.groups;
  for(i=0;i<G.length;i++)G[i].length=0;
  for(var y=0;y<gh;y++)for(var x=0;x<gw;x++){
    k=(y*gw+x)*4;var a=D[k+3]/255,off=BAY[((y+sRow)&7)*8+(x&7)]-.5;
    if(a+off*.7<=.5)continue;
    var r=D[k]+off*60,gg=D[k+1]+off*60,b=D[k+2]+off*60,best=0,bd=1e9;
    for(var q=0;q<PALC.length;q++){var c=PALC[q],dd=(r-c[0])*(r-c[0])+(gg-c[1])*(gg-c[1])+(b-c[2])*(b-c[2]);if(dd<bd){bd=dd;best=q}}
    if(best===PALC.length-1)continue;
    G[best].push(x,y);
  }
  var ctx=this.ctx;ctx.clearRect(0,0,cw,ch);
  for(i=0;i<G.length;i++){
    var arr=G[i];if(!arr.length)continue;
    var pc=PALC[i];ctx.fillStyle='rgb('+pc[0]+','+pc[1]+','+pc[2]+')';ctx.beginPath();
    for(j=0;j<arr.length;j+=2)ctx.rect(arr[j]*P,arr[j+1]*P,P,P);
    ctx.fill();
  }
};

var ivies=[],reach=0,maxT=0,last=-99,lastScroll=0,lastThemeLight=false;
function tick(now,force){
  var light=isLight();
  if(light!==lastThemeLight){
    lastThemeLight=light;
    if(light){
      reach=0;maxT=0;
      ivies.forEach(function(v){v.gen()});
    }
  }
  if(!force){if(document.hidden||!light||now-last<30)return;}
  last=now;
  var sy=window.pageYOffset||0,H=root.scrollHeight;
  var target=Math.min(H,sy+innerHeight*.92);maxT=Math.max(maxT,target);
  reach=reduce?maxT:reach+(maxT-reach)*.07+(reach<maxT?.8:0);if(reach>maxT)reach=maxT;
  var sv=clamp((sy-lastScroll)*.0008,-.03,.03);lastScroll=sy;
  for(var i=0;i<ivies.length;i++)ivies[i].frame(now,reach,sy,sv);
}
function init(){
  try{
    var st=document.createElement('style');
    st.textContent='.side-ivy{position:fixed;top:0;pointer-events:none;z-index:'+Z+';display:none}.side-ivy--left{left:0}.side-ivy--right{right:0}html.theme-light .side-ivy,html.side-ivy-force .side-ivy{display:block}';
    document.head.appendChild(st);
    if(FORCE)root.classList.add('side-ivy-force');
    ivies=[new Ivy('L'),new Ivy('R')];
    lastScroll=window.pageYOffset||0;
    lastThemeLight=isLight();
    var rt;addEventListener('resize',function(){clearTimeout(rt);rt=setTimeout(function(){ivies.forEach(function(v){v.build()})},250)});
    setInterval(function(){var H=Math.max(root.scrollHeight,innerHeight)+300;if(ivies.length&&Math.abs(H-ivies[0].H)>80)ivies.forEach(function(v){v.gen()})},1500);
    var broken=false;
    (function loop(now){if(broken)return;requestAnimationFrame(loop);try{tick(now)}catch(e){broken=true;console.error('[side-ivy] erreur :',e)}})(0);
    console.info('[side-ivy] lancé. Thème clair :',isLight(),'(ajoute ?ivy=force à l\'adresse pour ignorer le thème)');
  }catch(e){console.error('[side-ivy] impossible de démarrer :',e)}
}
window.__sideIvy={tick:tick,get ivies(){return ivies}};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();