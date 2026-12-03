'use strict';
// A QR code for the party lobby's invite (README "Psyche Party", release 281): made in the browser, so the party's code
// never leaves the page. Byte mode, error correction M, versions 1 to 10 (up to 213 bytes), the mask with the lowest
// penalty. After Project Nayuki's QR Code generator (MIT), cut down to what an invite link needs. QR is the page's
// script, as text; `make` runs the same code here for the selftest.

const QR = String.raw`
function qrMake(text){
 var data=Array.prototype.slice.call(new TextEncoder().encode(text));
 var EC=[0,10,16,26,18,24,16,18,22,22,26],NB=[0,1,1,1,2,2,4,4,4,5,5];
 function raw(v){var r=(16*v+128)*v+64;if(v>=2){var n=Math.floor(v/7)+2;r-=(25*n-10)*n-55;if(v>=7)r-=36;}return r;}
 function cap(v){return Math.floor(raw(v)/8)-EC[v]*NB[v];}
 var ver=0;for(var v=1;v<=10;v++){if(4+(v<10?8:16)+data.length*8<=cap(v)*8){ver=v;break;}}if(!ver)return null;
 var bits=[];function put(val,len){for(var i=len-1;i>=0;i--)bits.push((val>>>i)&1);}
 put(4,4);put(data.length,ver<10?8:16);data.forEach(function(b){put(b,8);});
 var cb=cap(ver)*8;put(0,Math.min(4,cb-bits.length));put(0,(8-bits.length%8)%8);for(var p=0xEC;bits.length<cb;p^=0xEC^0x11)put(p,8);
 var dw=[];for(var i=0;i<bits.length;i+=8){var x=0;for(var j=0;j<8;j++)x=(x<<1)|bits[i+j];dw.push(x);}
 function mul(x,y){var z=0;for(var i=7;i>=0;i--){z=(z<<1)^((z>>>7)*0x11D);z^=((y>>>i)&1)*x;}return z&255;}
 var deg=EC[ver],div=[];for(var i=0;i<deg-1;i++)div.push(0);div.push(1);var root=1;
 for(var i=0;i<deg;i++){for(var j=0;j<div.length;j++){div[j]=mul(div[j],root);if(j+1<div.length)div[j]^=div[j+1];}root=mul(root,2);}
 function rem(d){var r=div.map(function(){return 0;});d.forEach(function(b){var f=b^r.shift();r.push(0);div.forEach(function(c,i){r[i]^=mul(c,f);});});return r;}
 var nb=NB[ver],rc=Math.floor(raw(ver)/8),ns=nb-rc%nb,sl=Math.floor(rc/nb),blocks=[],k=0;
 for(var i=0;i<nb;i++){var dat=dw.slice(k,k+sl-deg+(i<ns?0:1));k+=dat.length;var e=rem(dat);if(i<ns)dat.push(0);blocks.push(dat.concat(e));}
 var all=[];for(var i=0;i<blocks[0].length;i++)blocks.forEach(function(b,j){if(i!==sl-deg||j>=ns)all.push(b[i]);});
 var n=ver*4+17,m=[],f=[];for(var y=0;y<n;y++){m.push(new Array(n).fill(false));f.push(new Array(n).fill(false));}
 function set(x,y,d){m[y][x]=d;f[y][x]=true;}
 for(var i=0;i<n;i++){set(6,i,i%2===0);set(i,6,i%2===0);}
 function finder(cx,cy){for(var dy=-4;dy<=4;dy++)for(var dx=-4;dx<=4;dx++){var d=Math.max(Math.abs(dx),Math.abs(dy)),x=cx+dx,y=cy+dy;if(x>=0&&x<n&&y>=0&&y<n)set(x,y,d!==2&&d!==4);}}
 finder(3,3);finder(n-4,3);finder(3,n-4);
 var al=[];if(ver>1){var na=Math.floor(ver/7)+2,step=Math.ceil((ver*4+4)/(na*2-2))*2;al=[6];for(var pos=n-7;al.length<na;pos-=step)al.splice(1,0,pos);}
 al.forEach(function(a,i){al.forEach(function(b,j){if((i===0&&j===0)||(i===0&&j===al.length-1)||(i===al.length-1&&j===0))return;for(var dy=-2;dy<=2;dy++)for(var dx=-2;dx<=2;dx++)set(a+dx,b+dy,Math.max(Math.abs(dx),Math.abs(dy))!==1);});});
 function format(mask){var d=mask,r=d;for(var i=0;i<10;i++)r=(r<<1)^((r>>>9)*0x537);var b=((d<<10)|r)^0x5412;function g(i){return ((b>>>i)&1)!==0;}
  for(var i=0;i<=5;i++)set(8,i,g(i));set(8,7,g(6));set(8,8,g(7));set(7,8,g(8));for(var i=9;i<15;i++)set(14-i,8,g(i));
  for(var i=0;i<8;i++)set(n-1-i,8,g(i));for(var i=8;i<15;i++)set(8,n-15+i,g(i));set(8,n-8,true);}
 format(0);
 if(ver>=7){var r=ver;for(var i=0;i<12;i++)r=(r<<1)^((r>>>11)*0x1F25);var vb=(ver<<12)|r;for(var i=0;i<18;i++){var a=n-11+i%3,b=Math.floor(i/3),d=((vb>>>i)&1)!==0;set(a,b,d);set(b,a,d);}}
 var i2=0;for(var right=n-1;right>=1;right-=2){if(right===6)right=5;for(var vt=0;vt<n;vt++)for(var j=0;j<2;j++){var x=right-j,up=((right+1)&2)===0,y=up?n-1-vt:vt;
  if(!f[y][x]&&i2<all.length*8){m[y][x]=((all[i2>>>3]>>>(7-(i2&7)))&1)!==0;i2++;}}}
 var MASKS=[function(x,y){return (x+y)%2===0;},function(x,y){return y%2===0;},function(x,y){return x%3===0;},function(x,y){return (x+y)%3===0;},
  function(x,y){return (Math.floor(x/3)+Math.floor(y/2))%2===0;},function(x,y){return x*y%2+x*y%3===0;},function(x,y){return (x*y%2+x*y%3)%2===0;},function(x,y){return ((x+y)%2+x*y%3)%2===0;}];
 function apply(k){for(var y=0;y<n;y++)for(var x=0;x<n;x++)if(!f[y][x]&&MASKS[k](x,y))m[y][x]=!m[y][x];}
 function penalty(){var s=0,dark=0,line=function(get){for(var a=0;a<n;a++){var run=1,seq=[];for(var b=0;b<n;b++){var c=get(a,b);seq.push(c?1:0);if(b>0&&c===get(a,b-1)){run++;if(run===5)s+=3;else if(run>5)s++;}else run=1;}
   var t=seq.join('');var re=/(?=(10111010000|00001011101))/g;while(re.exec(t)){s+=40;re.lastIndex++;}}};
  line(function(a,b){return m[a][b];});line(function(a,b){return m[b][a];});
  for(var y=0;y<n;y++)for(var x=0;x<n;x++){if(m[y][x])dark++;if(x<n-1&&y<n-1&&m[y][x]===m[y][x+1]&&m[y][x]===m[y+1][x]&&m[y][x]===m[y+1][x+1])s+=3;}
  return s+Math.floor(Math.abs(dark*20-n*n*10)/(n*n))*10;}
 var best=0,low=Infinity;for(var k=0;k<8;k++){apply(k);format(k);var p=penalty();if(p<low){low=p;best=k;}apply(k);}
 apply(best);format(best);return {size:n,modules:m};}
`;

function make(text) {
  return new Function(QR + '; return qrMake;')()(text);
}

module.exports = { QR, make };
