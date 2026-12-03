(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=(e,t,n)=>Math.min(n,Math.max(t,e)),t=(e,t)=>(e%t+t)%t,n=class{cols;rows;x;y;zoom=1;width=1;height=1;maxZoom=96;constructor(e,t){this.cols=e,this.rows=t,this.x=e/2,this.y=t/2}get minZoom(){return Math.min(this.width/this.cols,this.height/this.rows)}resize(e,t){this.width=Math.max(1,e),this.height=Math.max(1,t),this.clamp()}screenToWorld(e,t){return{x:this.x+(e-this.width/2)/this.zoom,y:this.y+(t-this.height/2)/this.zoom}}worldToScreen(e,t){return{x:(e-this.x)*this.zoom+this.width/2,y:(t-this.y)*this.zoom+this.height/2}}panBy(e,t){this.x-=e/this.zoom,this.y-=t/this.zoom,this.clamp()}zoomAt(t,n,r){let i=this.screenToWorld(t,n);this.zoom=e(this.zoom*r,this.minZoom,this.maxZoom),this.x=i.x-(t-this.width/2)/this.zoom,this.y=i.y-(n-this.height/2)/this.zoom,this.clamp()}set(e,t,n){this.x=e,this.y=t,this.zoom=n,this.clamp()}clamp(){this.zoom=e(this.zoom,this.minZoom,this.maxZoom),this.x=t(this.x,this.cols);let n=this.height/2/this.zoom;this.y=n*2>=this.rows?this.rows/2:e(this.y,n,this.rows-n)}},r=.1,i=Math.round(360/r),a=Math.round(180/r),o=`land-${i}x${a}.png`;function s(e,t=i){return(e%t+t)%t}function c(e,t){return t>=0&&t<1800?{col:s(Math.floor(e)),row:Math.floor(t)}:null}function l({col:e,row:t}){return{lon:-180+(e+.5)*r,lat:90-(t+.5)*r}}function u(e,t){return e===t||e!==null&&t!==null&&e.col===t.col&&e.row===t.row}function d(e,t){let n=e>=0?`пн. ш.`:`пд. ш.`,r=t>=0?`сх. д.`:`зх. д.`;return`${Math.abs(e).toFixed(2)}° ${n}, ${Math.abs(t).toFixed(2)}° ${r}`}var f={mouse:4,pen:6,touch:10};function p(e,t){let n=new Map,r=0,i=0,a=!1,o=1,s=0,c=0,l=t=>{let n=e.getBoundingClientRect();return{x:t.clientX-n.left,y:t.clientY-n.top}},u=()=>{let[e,t]=[...n.values()];o=Math.hypot(e.x-t.x,e.y-t.y)||1,s=(e.x+t.x)/2,c=(e.y+t.y)/2};e.addEventListener(`pointerdown`,o=>{if(o.pointerType===`mouse`&&o.button!==0)return;e.setPointerCapture(o.pointerId);let s=l(o);n.set(o.pointerId,s),t.interact(),n.size===1?(r=s.x,i=s.y,a=!1):(a=!0,n.size===2&&u())}),e.addEventListener(`pointermove`,e=>{let u=l(e),d=n.get(e.pointerId);if(!d)e.pointerType===`mouse`&&t.hover(u.x,u.y);else if(n.set(e.pointerId,u),n.size===1)!a&&Math.hypot(u.x-r,u.y-i)>(f[e.pointerType]??6)&&(a=!0),a&&t.pan(u.x-d.x,u.y-d.y),e.pointerType===`mouse`&&t.hover(u.x,u.y);else if(n.size===2){let[e,r]=[...n.values()],i=Math.hypot(e.x-r.x,e.y-r.y)||1,a=(e.x+r.x)/2,l=(e.y+r.y)/2;t.pan(a-s,l-c),t.pinch(a,l,i/o),o=i,s=a,c=l}});let d=(e,r)=>{if(n.delete(e.pointerId)){if(n.size===0&&!r&&!a){let n=l(e);t.tap(n.x,n.y)}n.size===2&&u()}};e.addEventListener(`pointerup`,e=>d(e,!1)),e.addEventListener(`pointercancel`,e=>d(e,!0)),e.addEventListener(`pointerleave`,e=>{e.pointerType===`mouse`&&n.size===0&&t.leave()}),e.addEventListener(`wheel`,n=>{n.preventDefault();let r=l(n),i=n.deltaMode===1?16:n.deltaMode===2?e.clientHeight:1;t.interact(),t.wheel(r.x,r.y,n.deltaY*i,n.ctrlKey)},{passive:!1})}var m=class{cols;rows;data;constructor(e,t,n){this.cols=e,this.rows=t,this.data=n}biome({col:e,row:t}){return this.data[t*this.cols+e]}isLand(e){return this.biome(e)!==0}};async function h(e,t,n){let r=await fetch(e);if(!r.ok)throw Error(`Не вдалося завантажити мапу (${r.status})`);let i=await createImageBitmap(await r.blob(),{colorSpaceConversion:`none`,premultiplyAlpha:`none`});if(i.width!==t||i.height!==n)throw Error(`Мапа ${i.width}×${i.height} не збігається з сіткою ${t}×${n}: запустіть npm run map`);let a=document.createElement(`canvas`);a.width=t,a.height=n;let o=a.getContext(`2d`,{willReadFrequently:!0});if(!o)throw Error(`Canvas 2D недоступний`);o.drawImage(i,0,0),i.close();let s=o.getImageData(0,0,t,n).data,c=new Uint8Array(t*n);for(let e=0;e<c.length;e++)c[e]=Math.min(3,Math.round(s[e*4]/85));return new m(t,n,c)}var g=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`,_=`#version 300 es
precision highp float;
precision highp int;

uniform vec2 uViewport;      // device pixels
uniform vec2 uCenter;        // world point at the screen centre, in cells
uniform float uZoom;         // device pixels per cell
uniform float uDpr;          // device pixels per CSS pixel
uniform vec2 uGrid;          // columns, rows
uniform sampler2D uLand;     // RGBA: grass, desert, tundra weights
uniform vec2 uHover;         // hovered cell, or (-1, -1)
uniform vec2 uSelected;      // selected cell, or (-1, -1)

uniform vec3 uSpace;
uniform vec3 uSea;
uniform vec3 uGrass;
uniform vec3 uDesert;
uniform vec3 uTundra;
uniform vec3 uHoverColor;
uniform vec3 uSelectedColor;

out vec4 outColor;

float sdRoundBox(vec2 p, vec2 halfSize, float radius) {
  vec2 q = abs(p) - halfSize + radius;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;
}

// Outline around a cell, sized in pixels so it stays visible when zoomed out.
float cellOutline(vec2 world, vec2 cell, float thickness) {
  if (cell.x < 0.0) return 0.0;
  vec2 d = world - (cell + 0.5);
  d.x -= uGrid.x * floor(d.x / uGrid.x + 0.5);   // nearest copy across the date line
  float halfSize = max(0.5 * uZoom, 6.0 * uDpr);
  float sd = sdRoundBox(d * uZoom, vec2(halfSize), halfSize * 0.4);
  return 1.0 - smoothstep(0.5 * thickness - 0.75, 0.5 * thickness + 0.75, abs(sd - 0.5 * thickness));
}

void main() {
  vec2 frag = vec2(gl_FragCoord.x, uViewport.y - gl_FragCoord.y);
  vec2 world = uCenter + (frag - 0.5 * uViewport) / uZoom;
  float px = 1.0 / uZoom;                           // one device pixel, in cells

  vec3 color = uSpace;
  if (world.y >= 0.0 && world.y < uGrid.y) {
    vec2 w = vec2(mod(world.x, uGrid.x), world.y);
    vec2 cell = floor(w);
    vec2 local = w - cell;

    // Zoomed out: smooth coastlines from the mipmaps. Zoomed in: crisp cells.
    vec3 b = textureGrad(uLand, w / uGrid, vec2(px / uGrid.x, 0.0), vec2(0.0, px / uGrid.y)).rgb;
    color = uSea * (1.0 - b.r - b.g - b.b) + uGrass * b.r + uDesert * b.g + uTundra * b.b;

    // Zoomed in: thin grid lines over solid land.
    float grid = smoothstep(4.0, 10.0, uZoom / uDpr);
    if (grid > 0.0) {
      vec3 t = texelFetch(uLand, ivec2(cell), 0).rgb;
      float isLand = step(0.5, t.r + t.g + t.b);
      vec2 edge = min(local, 1.0 - local) * uZoom;   // distance to the cell border, device px
      float d = min(edge.x, edge.y);
      float line = 1.0 - smoothstep(0.5 * uDpr - 0.5, 0.5 * uDpr + 0.5, d);
      color = mix(color, color * 0.86, line * grid * isLand);
    }

    if (cell == uSelected) color = mix(color, uSelectedColor, 0.35);
  }

  color = mix(color, uHoverColor, 0.85 * cellOutline(world, uHover, 2.0 * uDpr));
  color = mix(color, uSelectedColor, cellOutline(world, uSelected, 3.0 * uDpr));
  outColor = vec4(color, 1.0);
}
`,v=[`uViewport`,`uCenter`,`uZoom`,`uDpr`,`uGrid`,`uLand`,`uHover`,`uSelected`,`uSpace`,`uSea`,`uGrass`,`uDesert`,`uTundra`,`uHoverColor`,`uSelectedColor`],y=class{canvas;land;gl;program=null;vao=null;landTexture=null;uniforms={};constructor(e,t){this.canvas=e,this.land=t;let n=e.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`high-performance`});if(!n)throw Error(`WebGL2 is not available`);this.gl=n,this.init()}init(){let e=this.gl;this.program=x(e,g,_);for(let t of v)this.uniforms[t]=e.getUniformLocation(this.program,t);this.vao=e.createVertexArray(),this.landTexture=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.landTexture),e.pixelStorei(e.UNPACK_ALIGNMENT,1);let{cols:t,rows:n,data:r}=this.land,i=new Uint8Array(t*n*4);for(let e=0;e<r.length;e++)r[e]&&(i[e*4+r[e]-1]=255);e.texImage2D(e.TEXTURE_2D,0,e.RGBA8,t,n,0,e.RGBA,e.UNSIGNED_BYTE,i),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.generateMipmap(e.TEXTURE_2D)}resize(e,t,n){let r=Math.max(1,Math.round(e*n)),i=Math.max(1,Math.round(t*n));(this.canvas.width!==r||this.canvas.height!==i)&&(this.canvas.width=r,this.canvas.height=i)}render(e,t,n,r){let i=this.gl;if(i.isContextLost()||!this.program)return;let a=this.uniforms,o=this.canvas.width/e.width;i.viewport(0,0,this.canvas.width,this.canvas.height),i.useProgram(this.program),i.bindVertexArray(this.vao),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,this.landTexture),i.uniform2f(a.uViewport,this.canvas.width,this.canvas.height),i.uniform2f(a.uCenter,e.x,e.y),i.uniform1f(a.uZoom,e.zoom*o),i.uniform1f(a.uDpr,o),i.uniform2f(a.uGrid,this.land.cols,this.land.rows),i.uniform1i(a.uLand,0),i.uniform2f(a.uHover,t?t.col:-1,t?t.row:-1),i.uniform2f(a.uSelected,n?n.col:-1,n?n.row:-1),i.uniform3fv(a.uSpace,r.space),i.uniform3fv(a.uSea,r.sea),i.uniform3fv(a.uGrass,r.grass),i.uniform3fv(a.uDesert,r.desert),i.uniform3fv(a.uTundra,r.tundra),i.uniform3fv(a.uHoverColor,r.hover),i.uniform3fv(a.uSelectedColor,r.selected),i.drawArrays(i.TRIANGLES,0,3)}};function b(e,t,n){let r=e.createShader(t);if(!r)throw Error(`Could not create shader`);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS)&&!e.isContextLost())throw Error(`Shader compile error: ${e.getShaderInfoLog(r)}`);return r}function x(e,t,n){let r=e.createProgram();if(!r)throw Error(`Could not create program`);if(e.attachShader(r,b(e,e.VERTEX_SHADER,t)),e.attachShader(r,b(e,e.FRAGMENT_SHADER,n)),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)&&!e.isContextLost())throw Error(`Program link error: ${e.getProgramInfoLog(r)}`);return r}var S=e=>document.getElementById(e),C=S(`map`),w=S(`status`),T=S(`hint`),E=S(`info`),D=S(`info-kind`),O=S(`info-coords`),k=S(`info-cell`),A=S(`info-badge`),j=[`sea`,`grass`,`desert`,`tundra`],M=[`Вода`,`Земля`,`Пустеля`,`Тундра`];function N(e,t=!1){w.hidden=e===null,w.textContent=e??``,w.classList.toggle(`error`,t)}function P(e){let t=e.trim().replace(/^#/,``);if(!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t))return[1,0,1];t.length<=4&&(t=[...t].map(e=>e+e).join(``));let n=parseInt(t.slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}function F(){let e=getComputedStyle(document.documentElement),t=t=>P(e.getPropertyValue(t));return{space:t(`--map-space`),sea:t(`--map-sea`),grass:t(`--map-grass`),desert:t(`--map-desert`),tundra:t(`--map-tundra`),hover:t(`--map-hover`),selected:t(`--map-selected`)}}function I(){let e=location.hash.slice(1).split(`,`).map(Number);if(e.length!==3||e.some(e=>!Number.isFinite(e)))return null;let[t,n,i]=e;return{x:(n+180)/r,y:(90-t)/r,zoom:i}}function L(e){let t=90-e.y*r,n=e.x*r-180;try{history.replaceState(null,``,`#${t.toFixed(2)},${n.toFixed(2)},${e.zoom.toFixed(2)}`)}catch{}}async function R(){let e;try{e=await h(`./world/${o}`,i,a)}catch(e){console.error(e),N(e instanceof Error?e.message:`Не вдалося завантажити мапу`,!0);return}let t;try{t=new y(C,e)}catch(e){console.error(e),N(`Ваш браузер не підтримує WebGL 2, тому мапа не малюється. Спробуйте свіжий Chrome, Firefox, Edge або Safari.`,!0);return}let r=new n(i,a),s=F(),f=null,m=null,g=null,_=r.zoom,v=0,b=0,x=null,w=0,P=0,R=!1,z=0,B=e=>Math.min(r.maxZoom,Math.max(r.minZoom,e)),V=()=>{w||R||(P=performance.now(),w=requestAnimationFrame(K))},H=(e,t)=>{let n=r.screenToWorld(e,t);return c(n.x,n.y)};function U(){let t=f??m;if(!t){E.hidden=!0;return}let n=e.biome(t),{lat:r,lon:i}=l(t);E.hidden=!1,E.dataset.kind=j[n],D.textContent=M[n],O.textContent=d(r,i),k.textContent=`Клітинка ${t.col} : ${t.row}`,A.hidden=!u(t,m)}function W(){let e=g?H(g.x,g.y):null;u(e,f)||(f=e,U(),V())}function G(){W(),V(),clearTimeout(z),z=window.setTimeout(()=>L(r),400)}function K(e){w=0,R=!0;let n=Math.min(.05,Math.max(0,(e-P)/1e3));P=e;let i=!1,a=!1;if(x){let t=Math.min(1,(e-x.start)/x.duration),n=t<.5?4*t*t*t:1-(-2*t+2)**3/2;r.set(x.x0+x.dx*n,x.y0+(x.y1-x.y0)*n,x.z0*(x.z1/x.z0)**n),a=!0,t<1?i=!0:(x=null,_=r.zoom)}else{_=B(_);let e=_/r.zoom;Math.abs(Math.log(e))>.001?(r.zoomAt(v,b,e**(1-Math.exp(-n/.07))),i=!0,a=!0):e!==1&&(r.zoomAt(v,b,e),a=!0)}a&&G(),t.render(r,f,m,s),R=!1,i&&(w=requestAnimationFrame(K))}function q(e,t=r.width/2,n=r.height/2){x=null,v=t,b=n,_=B(_*e),Z(),V()}function J(e,t,n,a=650){let o=e-r.x;o-=i*Math.round(o/i),x={start:performance.now(),duration:a,x0:r.x,dx:o,y0:r.y,y1:t,z0:r.zoom,z1:n},V()}let Y=()=>J(i/2,a/2,r.minZoom),X=!1;function Z(){X||(X=!0,T.classList.add(`gone`))}window.setTimeout(Z,9e3),p(C,{pan(e,t){x=null,r.panBy(e,t),C.classList.add(`dragging`),G()},pinch(e,t,n){x=null,r.zoomAt(e,t,n),_=r.zoom,G()},wheel(e,t,n,r){q(Math.exp(-n*(r?.01:.002)),e,t)},hover(e,t){g={x:e,y:t},W()},leave(){g=null,W()},tap(e,t){let n=H(e,t);m=n&&!u(n,m)?n:null,U(),V()},interact:Z}),window.addEventListener(`pointerup`,()=>C.classList.remove(`dragging`)),S(`zoom-in`).addEventListener(`click`,()=>q(2)),S(`zoom-out`).addEventListener(`click`,()=>q(.5)),S(`zoom-fit`).addEventListener(`click`,Y),window.addEventListener(`keydown`,e=>{if(!(e.metaKey||e.ctrlKey||e.altKey)){switch(e.key){case`+`:case`=`:q(2);break;case`-`:case`_`:q(.5);break;case`0`:Y();break;case`ArrowLeft`:r.panBy(140,0);break;case`ArrowRight`:r.panBy(-140,0);break;case`ArrowUp`:r.panBy(0,140);break;case`ArrowDown`:r.panBy(0,-140);break;case`Escape`:m=null,U();break;default:return}e.preventDefault(),Z(),G()}}),new MutationObserver(()=>{s=F(),V()}).observe(document.documentElement,{attributes:!0,attributeFilter:[`data-theme`]}),C.addEventListener(`webglcontextlost`,e=>e.preventDefault()),C.addEventListener(`webglcontextrestored`,()=>{t.init(),V()});let Q=!0;new ResizeObserver(()=>{let e=C.clientWidth,n=C.clientHeight,o=r.zoom<=r.minZoom*1.001;if(r.resize(e,n),t.resize(e,n,Math.min(window.devicePixelRatio||1,2)),Q){Q=!1;let t=I();t?r.set(t.x,t.y,t.zoom):r.set(i/2,a/2,n>e?n/a:r.minZoom)}else o&&r.set(r.x,r.y,r.minZoom);_=r.zoom,W(),t.render(r,f,m,s)}).observe(C),N(null)}R();