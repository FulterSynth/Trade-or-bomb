(function(){let e=document.createElement(`link`).relList;if(e&&e.supports&&e.supports(`modulepreload`))return;for(let e of document.querySelectorAll(`link[rel="modulepreload"]`))n(e);new MutationObserver(e=>{for(let t of e)if(t.type===`childList`)for(let e of t.addedNodes)e.tagName===`LINK`&&e.rel===`modulepreload`&&n(e)}).observe(document,{childList:!0,subtree:!0});function t(e){let t={};return e.integrity&&(t.integrity=e.integrity),e.referrerPolicy&&(t.referrerPolicy=e.referrerPolicy),t.credentials=e.crossOrigin===`use-credentials`?`include`:e.crossOrigin===`anonymous`?`omit`:`same-origin`,t}function n(e){if(e.ep)return;e.ep=!0;let n=t(e);fetch(e.href,n)}})();var e=(e,t,n)=>Math.min(n,Math.max(t,e)),t=(e,t)=>(e%t+t)%t,n=class{cols;rows;x;y;zoom=1;width=1;height=1;maxZoom=96;constructor(e,t){this.cols=e,this.rows=t,this.x=e/2,this.y=t/2}get minZoom(){return Math.min(this.width/this.cols,this.height/this.rows)}resize(e,t){this.width=Math.max(1,e),this.height=Math.max(1,t),this.clamp()}screenToWorld(e,t){return{x:this.x+(e-this.width/2)/this.zoom,y:this.y+(t-this.height/2)/this.zoom}}worldToScreen(e,t){return{x:(e-this.x)*this.zoom+this.width/2,y:(t-this.y)*this.zoom+this.height/2}}panBy(e,t){this.x-=e/this.zoom,this.y-=t/this.zoom,this.clamp()}zoomAt(t,n,r){let i=this.screenToWorld(t,n);this.zoom=e(this.zoom*r,this.minZoom,this.maxZoom),this.x=i.x-(t-this.width/2)/this.zoom,this.y=i.y-(n-this.height/2)/this.zoom,this.clamp()}set(e,t,n){this.x=e,this.y=t,this.zoom=n,this.clamp()}clamp(){this.zoom=e(this.zoom,this.minZoom,this.maxZoom),this.x=t(this.x,this.cols);let n=this.height/2/this.zoom;this.y=n*2>=this.rows?this.rows/2:e(this.y,n,this.rows-n)}},r=.25,i=Math.round(360/r);Math.round(180/r);var a=`land-${i}x720.png`;function o(e,t=i){return(e%t+t)%t}function s(e,t){return t>=0&&t<720?{col:o(Math.floor(e)),row:Math.floor(t)}:null}function c({col:e,row:t}){return{lon:-180+(e+.5)*r,lat:90-(t+.5)*r}}function l(e,t){return e===t||e!==null&&t!==null&&e.col===t.col&&e.row===t.row}function u(e,t){let n=e>=0?`пн. ш.`:`пд. ш.`,r=t>=0?`сх. д.`:`зх. д.`;return`${Math.abs(e).toFixed(2)}° ${n}, ${Math.abs(t).toFixed(2)}° ${r}`}var d={mouse:4,pen:6,touch:10};function f(e,t){let n=new Map,r=0,i=0,a=!1,o=1,s=0,c=0,l=t=>{let n=e.getBoundingClientRect();return{x:t.clientX-n.left,y:t.clientY-n.top}},u=()=>{let[e,t]=[...n.values()];o=Math.hypot(e.x-t.x,e.y-t.y)||1,s=(e.x+t.x)/2,c=(e.y+t.y)/2};e.addEventListener(`pointerdown`,o=>{if(o.pointerType===`mouse`&&o.button!==0)return;e.setPointerCapture(o.pointerId);let s=l(o);n.set(o.pointerId,s),t.interact(),n.size===1?(r=s.x,i=s.y,a=!1):(a=!0,n.size===2&&u())}),e.addEventListener(`pointermove`,e=>{let u=l(e),f=n.get(e.pointerId);if(!f)e.pointerType===`mouse`&&t.hover(u.x,u.y);else if(n.set(e.pointerId,u),n.size===1)!a&&Math.hypot(u.x-r,u.y-i)>(d[e.pointerType]??6)&&(a=!0),a&&t.pan(u.x-f.x,u.y-f.y),e.pointerType===`mouse`&&t.hover(u.x,u.y);else if(n.size===2){let[e,r]=[...n.values()],i=Math.hypot(e.x-r.x,e.y-r.y)||1,a=(e.x+r.x)/2,l=(e.y+r.y)/2;t.pan(a-s,l-c),t.pinch(a,l,i/o),o=i,s=a,c=l}});let f=(e,r)=>{if(n.delete(e.pointerId)){if(n.size===0&&!r&&!a){let n=l(e);t.tap(n.x,n.y)}n.size===2&&u()}};e.addEventListener(`pointerup`,e=>f(e,!1)),e.addEventListener(`pointercancel`,e=>f(e,!0)),e.addEventListener(`pointerleave`,e=>{e.pointerType===`mouse`&&n.size===0&&t.leave()}),e.addEventListener(`wheel`,n=>{n.preventDefault();let r=l(n),i=n.deltaMode===1?16:n.deltaMode===2?e.clientHeight:1;t.interact(),t.wheel(r.x,r.y,n.deltaY*i,n.ctrlKey)},{passive:!1})}var p=class{cols;rows;data;constructor(e,t,n){this.cols=e,this.rows=t,this.data=n}isLand({col:e,row:t}){return this.data[t*this.cols+e]>127}};async function m(e,t,n){let r=await fetch(e);if(!r.ok)throw Error(`Не вдалося завантажити мапу (${r.status})`);let i=await createImageBitmap(await r.blob(),{colorSpaceConversion:`none`,premultiplyAlpha:`none`});if(i.width!==t||i.height!==n)throw Error(`Мапа ${i.width}×${i.height} не збігається з сіткою ${t}×${n}: запустіть npm run map`);let a=document.createElement(`canvas`);a.width=t,a.height=n;let o=a.getContext(`2d`,{willReadFrequently:!0});if(!o)throw Error(`Canvas 2D недоступний`);o.drawImage(i,0,0),i.close();let s=o.getImageData(0,0,t,n).data,c=new Uint8Array(t*n);for(let e=0;e<c.length;e++)c[e]=s[e*4]>127?255:0;return new p(t,n,c)}var h=`#version 300 es
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}
`,g=`#version 300 es
precision highp float;
precision highp int;

uniform vec2 uViewport;      // device pixels
uniform vec2 uCenter;        // world point at the screen centre, in cells
uniform float uZoom;         // device pixels per cell
uniform float uDpr;          // device pixels per CSS pixel
uniform vec2 uGrid;          // columns, rows
uniform sampler2D uLand;     // R8: 1 = land
uniform vec2 uHover;         // hovered cell, or (-1, -1)
uniform vec2 uSelected;      // selected cell, or (-1, -1)

uniform vec3 uSpace;
uniform vec3 uSea;
uniform vec3 uLandFill;
uniform vec3 uLandEdge;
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
    float land = textureGrad(uLand, w / uGrid, vec2(px / uGrid.x, 0.0), vec2(0.0, px / uGrid.y)).r;
    color = mix(uSea, uLandFill, land);

    // Zoomed in: every land cell becomes a rounded tile.
    float tiles = smoothstep(6.0, 14.0, uZoom / uDpr);
    if (tiles > 0.0) {
      float isLand = step(0.5, texelFetch(uLand, ivec2(cell), 0).r);
      float gap = max(0.07, 1.25 * px);
      float sd = sdRoundBox(local - 0.5, vec2(0.5 - 0.5 * gap), 0.22);
      float inside = 1.0 - smoothstep(-0.75 * px, 0.75 * px, sd);
      color = mix(color, mix(uLandEdge, uLandFill, inside), tiles * isLand);
    }

    if (cell == uSelected) color = mix(color, uSelectedColor, 0.35);
  }

  color = mix(color, uHoverColor, 0.85 * cellOutline(world, uHover, 2.0 * uDpr));
  color = mix(color, uSelectedColor, cellOutline(world, uSelected, 3.0 * uDpr));
  outColor = vec4(color, 1.0);
}
`,_=[`uViewport`,`uCenter`,`uZoom`,`uDpr`,`uGrid`,`uLand`,`uHover`,`uSelected`,`uSpace`,`uSea`,`uLandFill`,`uLandEdge`,`uHoverColor`,`uSelectedColor`],v=class{canvas;land;gl;program=null;vao=null;landTexture=null;uniforms={};constructor(e,t){this.canvas=e,this.land=t;let n=e.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1,stencil:!1,powerPreference:`high-performance`});if(!n)throw Error(`WebGL2 is not available`);this.gl=n,this.init()}init(){let e=this.gl;this.program=b(e,h,g);for(let t of _)this.uniforms[t]=e.getUniformLocation(this.program,t);this.vao=e.createVertexArray(),this.landTexture=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.landTexture),e.pixelStorei(e.UNPACK_ALIGNMENT,1),e.texImage2D(e.TEXTURE_2D,0,e.R8,this.land.cols,this.land.rows,0,e.RED,e.UNSIGNED_BYTE,this.land.data),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.REPEAT),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR_MIPMAP_LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST),e.generateMipmap(e.TEXTURE_2D)}resize(e,t,n){let r=Math.max(1,Math.round(e*n)),i=Math.max(1,Math.round(t*n));(this.canvas.width!==r||this.canvas.height!==i)&&(this.canvas.width=r,this.canvas.height=i)}render(e,t,n,r){let i=this.gl;if(i.isContextLost()||!this.program)return;let a=this.uniforms,o=this.canvas.width/e.width;i.viewport(0,0,this.canvas.width,this.canvas.height),i.useProgram(this.program),i.bindVertexArray(this.vao),i.activeTexture(i.TEXTURE0),i.bindTexture(i.TEXTURE_2D,this.landTexture),i.uniform2f(a.uViewport,this.canvas.width,this.canvas.height),i.uniform2f(a.uCenter,e.x,e.y),i.uniform1f(a.uZoom,e.zoom*o),i.uniform1f(a.uDpr,o),i.uniform2f(a.uGrid,this.land.cols,this.land.rows),i.uniform1i(a.uLand,0),i.uniform2f(a.uHover,t?t.col:-1,t?t.row:-1),i.uniform2f(a.uSelected,n?n.col:-1,n?n.row:-1),i.uniform3fv(a.uSpace,r.space),i.uniform3fv(a.uSea,r.sea),i.uniform3fv(a.uLandFill,r.landFill),i.uniform3fv(a.uLandEdge,r.landEdge),i.uniform3fv(a.uHoverColor,r.hover),i.uniform3fv(a.uSelectedColor,r.selected),i.drawArrays(i.TRIANGLES,0,3)}};function y(e,t,n){let r=e.createShader(t);if(!r)throw Error(`Could not create shader`);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS)&&!e.isContextLost())throw Error(`Shader compile error: ${e.getShaderInfoLog(r)}`);return r}function b(e,t,n){let r=e.createProgram();if(!r)throw Error(`Could not create program`);if(e.attachShader(r,y(e,e.VERTEX_SHADER,t)),e.attachShader(r,y(e,e.FRAGMENT_SHADER,n)),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)&&!e.isContextLost())throw Error(`Program link error: ${e.getProgramInfoLog(r)}`);return r}var x=e=>document.getElementById(e),S=x(`map`),C=x(`status`),w=x(`hint`),T=x(`info`),E=x(`info-kind`),D=x(`info-coords`),O=x(`info-cell`),k=x(`info-badge`);function A(e,t=!1){C.hidden=e===null,C.textContent=e??``,C.classList.toggle(`error`,t)}function j(e){let t=e.trim().replace(/^#/,``);if(!/^([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t))return[1,0,1];t.length<=4&&(t=[...t].map(e=>e+e).join(``));let n=parseInt(t.slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}function M(){let e=getComputedStyle(document.documentElement),t=t=>j(e.getPropertyValue(t));return{space:t(`--map-space`),sea:t(`--map-sea`),landFill:t(`--map-land`),landEdge:t(`--map-land-edge`),hover:t(`--map-hover`),selected:t(`--map-selected`)}}function N(){let e=location.hash.slice(1).split(`,`).map(Number);if(e.length!==3||e.some(e=>!Number.isFinite(e)))return null;let[t,n,i]=e;return{x:(n+180)/r,y:(90-t)/r,zoom:i}}function P(e){let t=90-e.y*r,n=e.x*r-180;try{history.replaceState(null,``,`#${t.toFixed(2)},${n.toFixed(2)},${e.zoom.toFixed(2)}`)}catch{}}async function F(){let e;try{e=await m(`./world/${a}`,i,720)}catch(e){console.error(e),A(e instanceof Error?e.message:`Не вдалося завантажити мапу`,!0);return}let t;try{t=new v(S,e)}catch(e){console.error(e),A(`Ваш браузер не підтримує WebGL 2, тому мапа не малюється. Спробуйте свіжий Chrome, Firefox, Edge або Safari.`,!0);return}let r=new n(i,720),o=M(),d=null,p=null,h=null,g=r.zoom,_=0,y=0,b=null,C=0,j=0,F=!1,I=0,L=e=>Math.min(r.maxZoom,Math.max(r.minZoom,e)),R=()=>{C||F||(j=performance.now(),C=requestAnimationFrame(U))},z=(e,t)=>{let n=r.screenToWorld(e,t);return s(n.x,n.y)};function B(){let t=d??p;if(!t){T.hidden=!0;return}let n=e.isLand(t),{lat:r,lon:i}=c(t);T.hidden=!1,T.dataset.kind=n?`land`:`sea`,E.textContent=n?`Суша`:`Вода`,D.textContent=u(r,i),O.textContent=`Клітинка ${t.col} : ${t.row}`,k.hidden=!l(t,p)}function V(){let e=h?z(h.x,h.y):null;l(e,d)||(d=e,B(),R())}function H(){V(),R(),clearTimeout(I),I=window.setTimeout(()=>P(r),400)}function U(e){C=0,F=!0;let n=Math.min(.05,Math.max(0,(e-j)/1e3));j=e;let i=!1,a=!1;if(b){let t=Math.min(1,(e-b.start)/b.duration),n=t<.5?4*t*t*t:1-(-2*t+2)**3/2;r.set(b.x0+b.dx*n,b.y0+(b.y1-b.y0)*n,b.z0*(b.z1/b.z0)**n),a=!0,t<1?i=!0:(b=null,g=r.zoom)}else{g=L(g);let e=g/r.zoom;Math.abs(Math.log(e))>.001?(r.zoomAt(_,y,e**(1-Math.exp(-n/.07))),i=!0,a=!0):e!==1&&(r.zoomAt(_,y,e),a=!0)}a&&H(),t.render(r,d,p,o),F=!1,i&&(C=requestAnimationFrame(U))}function W(e,t=r.width/2,n=r.height/2){b=null,_=t,y=n,g=L(g*e),J(),R()}function G(e,t,n,a=650){let o=e-r.x;o-=i*Math.round(o/i),b={start:performance.now(),duration:a,x0:r.x,dx:o,y0:r.y,y1:t,z0:r.zoom,z1:n},R()}let K=()=>G(i/2,360,r.minZoom),q=!1;function J(){q||(q=!0,w.classList.add(`gone`))}window.setTimeout(J,9e3),f(S,{pan(e,t){b=null,r.panBy(e,t),S.classList.add(`dragging`),H()},pinch(e,t,n){b=null,r.zoomAt(e,t,n),g=r.zoom,H()},wheel(e,t,n,r){W(Math.exp(-n*(r?.01:.002)),e,t)},hover(e,t){h={x:e,y:t},V()},leave(){h=null,V()},tap(e,t){let n=z(e,t);p=n&&!l(n,p)?n:null,B(),R()},interact:J}),window.addEventListener(`pointerup`,()=>S.classList.remove(`dragging`)),x(`zoom-in`).addEventListener(`click`,()=>W(2)),x(`zoom-out`).addEventListener(`click`,()=>W(.5)),x(`zoom-fit`).addEventListener(`click`,K),window.addEventListener(`keydown`,e=>{if(!(e.metaKey||e.ctrlKey||e.altKey)){switch(e.key){case`+`:case`=`:W(2);break;case`-`:case`_`:W(.5);break;case`0`:K();break;case`ArrowLeft`:r.panBy(140,0);break;case`ArrowRight`:r.panBy(-140,0);break;case`ArrowUp`:r.panBy(0,140);break;case`ArrowDown`:r.panBy(0,-140);break;case`Escape`:p=null,B();break;default:return}e.preventDefault(),J(),H()}});let Y=()=>{o=M(),R()};matchMedia(`(prefers-color-scheme: dark)`).addEventListener(`change`,Y),new MutationObserver(Y).observe(document.documentElement,{attributes:!0,attributeFilter:[`data-theme`]}),S.addEventListener(`webglcontextlost`,e=>e.preventDefault()),S.addEventListener(`webglcontextrestored`,()=>{t.init(),R()});let X=!0;new ResizeObserver(()=>{let e=S.clientWidth,n=S.clientHeight,a=r.zoom<=r.minZoom*1.001;if(r.resize(e,n),t.resize(e,n,Math.min(window.devicePixelRatio||1,2)),X){X=!1;let t=N();t?r.set(t.x,t.y,t.zoom):r.set(i/2,360,n>e?n/720:r.minZoom)}else a&&r.set(r.x,r.y,r.minZoom);g=r.zoom,V(),t.render(r,d,p,o)}).observe(S),A(null)}F();