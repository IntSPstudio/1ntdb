const receiptPath = "/api/finance/receipts";
const bankFolders = ["receipts","projects","manuals","service","products","images","documents"];
const bankTypes = "application/pdf,image/jpeg,image/png,image/heic,image/heif,image/avif,image/webp,.heic,.heif";

function bankButton(parent,label,action) {
  const button = document.createElement("button");
  button.type="button";
  button.textContent=label;
  button.className="table-action";
  button.onclick=async () => {
    button.disabled=true;
    try { await action(); }
    catch (e) {
      const error = button.closest("dialog")?.querySelector("[role=alert]");
      if (error) error.textContent=e.message;
      else showNotice(e.message,"error");
    } finally { button.disabled=false; }
  };
  parent.append(button);
  return button;
}

function bankDialog(title) {
  const dialog=document.createElement("dialog");
  dialog.className="bank-dialog";
  dialog.innerHTML="<header><strong></strong></header><div></div><p role='alert'></p>";
  dialog.querySelector("strong").textContent=title;
  bankButton(dialog.querySelector("header"),settingsText("Close","Sulje"),()=>dialog.close());
  document.body.append(dialog);
  dialog.addEventListener("close",()=>dialog.remove(),{once:true});
  dialog.showModal();
  return dialog;
}

async function bankFetch(path,options={}) {
  const token=state.accessToken;
  if (!token) throw new Error("Sign in first.");
  const response=await fetch(path,{...options,cache:"no-store",
    headers:{...options.headers,Authorization:`Bearer ${token}`}});
  if (state.accessToken!==token) throw new Error("Session changed.");
  if (!response.ok) {
    const error=await response.json().catch(()=>({}));
    const detail=Array.isArray(error.detail) ? error.detail.map(item=>item.msg).join(" · ") : error.detail;
    throw new Error([response.status,detail || "File unavailable."].join(" · "));
  }
  return response;
}

async function previewFile(doc) {
  const t=settingsText;
  const dialog=bankDialog(doc.title);
  const content=dialog.querySelector("div");
  content.textContent=t("Opening…","Avataan…");
  try {
    const blob=await (await bankFetch(`/api/files/${doc.id}/content`)).blob();
    if (!dialog.open) return;
    const url=URL.createObjectURL(blob);
    dialog.addEventListener("close",()=>URL.revokeObjectURL(url),{once:true});
    const preview=document.createElement(blob.type==="application/pdf"?"iframe":"img");
    preview.title=doc.title;
    preview.src=url;
    const link=document.createElement("a");
    link.href=url;
    link.download="document."+(blob.type==="image/jpeg" ? "jpg" : blob.type.split("/")[1]);
    preview.onerror=()=>preview.replaceWith(t("Preview unavailable. Download the original to view it.",
      "Esikatselu ei onnistu tässä selaimessa. Voit ladata alkuperäisen tiedoston."));
    link.textContent=t("Download original","Lataa tiedosto");
    content.replaceChildren(link,preview);
  } catch (e) { content.textContent=e.message; }
}

// Construct an image-only PDF. All offsets are byte lengths, including the JPEG stream.
function jpegPdf(jpeg,width,height) {
  const scale=Math.min(595/width,842/height);
  const w=(width*scale).toFixed(2), h=(height*scale).toFixed(2);
  const paint=`q ${w} 0 0 ${h} 0 0 cm /Photo Do Q\n`;
  const pieces=[], offsets=[];
  let size=0;
  function write(data) {
    const bytes=typeof data==="string" ? new TextEncoder().encode(data) : data;
    pieces.push(bytes);
    size+=bytes.byteLength;
  }
  function object(id,data,stream) {
    offsets.push(size);
    write(`${id} 0 obj\n<< ${data} >>\n`);
    if (stream) { write("stream\n"); write(stream); write("\nendstream\n"); }
    write("endobj\n");
  }
  write("%PDF-1.4\n");
  object(1,"/Type /Catalog /Pages 2 0 R");
  object(2,"/Type /Pages /Count 1 /Kids [3 0 R]");
  object(3,`/Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Photo 4 0 R >> >> /Contents 5 0 R`);
  object(4,`/Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.byteLength}`,jpeg);
  object(5,`/Length ${paint.length}`,paint);
  const xref=size;
  write("xref\n0 6\n0000000000 65535 f \n");
  for (const offset of offsets) write(String(offset).padStart(10,"0")+" 00000 n \n");
  write(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(pieces,{type:"application/pdf"});
}

function receiptCorners() {
  return [[0,0],[1,0],[1,1],[0,1]];
}

function rotateCorners(points) {
  return points.map((_,i)=>{
    const [x,y]=points[(i+3)%4];
    return [1-y,x];
  });
}

function validCorners(points) {
  // Consistent positive turns keep the outline convex and the mapping invertible.
  return points.every(([x,y],i)=>{
    const [a,b]=points[(i+1)%4], [c,d]=points[(i+2)%4];
    return x>=0 && x<=1 && y>=0 && y<=1 &&
      (a-x)*(d-b)-(b-y)*(c-a)>0.0005 && Math.hypot(a-x,b-y)>0.025;
  });
}

// Map the unit square of the output back into the photographed quadrilateral.
function receiptTransform(points) {
  if (!validCorners(points)) throw new Error("Invalid receipt outline.");
  const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]]=points;
  const dx1=x1-x2, dx2=x3-x2, dx3=x0-x1+x2-x3;
  const dy1=y1-y2, dy2=y3-y2, dy3=y0-y1+y2-y3;
  const det=dx1*dy2-dx2*dy1;
  const g=(dx3*dy2-dx2*dy3)/det, h=(dx1*dy3-dx3*dy1)/det;
  return [x1-x0+g*x1,x3-x0+h*x3,x0,y1-y0+g*y1,y3-y0+h*y3,y0,g,h];
}

function warpReceipt(source,output,points) {
  const [a,b,c,d,e,f,g,h]=receiptTransform(points);
  const {width:w,height:hgt,data:src}=source;
  const {width,height,data:dst}=output;
  for (let y=0;y<height;y++) {
    const v=(y+0.5)/height;
    for (let x=0;x<width;x++) {
      const u=(x+0.5)/width, z=g*u+h*v+1;
      const sx=Math.max(0,Math.min(w-1,(a*u+b*v+c)*w/z-0.5));
      const sy=Math.max(0,Math.min(hgt-1,(d*u+e*v+f)*hgt/z-0.5));
      const ix=Math.floor(sx), iy=Math.floor(sy);
      const fx=sx-ix, fy=sy-iy;
      const p=4*(iy*w+ix), q=p+(ix+1<w?4:0), step=iy+1<hgt?4*w:0;
      const out=4*(y*width+x);
      for (let k=0;k<3;k++) {
        const top=src[p+k]*(1-fx)+src[q+k]*fx;
        const bottom=src[p+step+k]*(1-fx)+src[q+step+k]*fx;
        dst[out+k]=top*(1-fy)+bottom*fy;
      }
      dst[out+3]=255;
    }
  }
}

function straightenReceipt(canvas,image,turn,points,limit) {
  const xs=points.map(p=>p[0]), ys=points.map(p=>p[1]);
  const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys);
  const bounds={left,right,top,bottom};
  const local=points.map(([x,y])=>[(x-left)/(right-left),(y-top)/(bottom-top)]);
  const square=receiptCorners();
  if (local.every(([x,y],i)=>x===square[i][0] && y===square[i][1])) {
    drawPhoto(canvas,image,turn,bounds,limit);
    return;
  }
  const w=turn%2 ? image.height : image.width;
  const h=turn%2 ? image.width : image.height;
  const side=(i,j)=>Math.hypot((xs[i]-xs[j])*w,(ys[i]-ys[j])*h);
  const width=Math.max(side(0,1),side(3,2)), height=Math.max(side(0,3),side(1,2));
  const scale=Math.min(1,limit/Math.max(width,height));
  const input=document.createElement("canvas");
  drawPhoto(input,image,turn,bounds,limit);
  const source=input.getContext("2d").getImageData(0,0,input.width,input.height);
  input.width=input.height=1;
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  const ctx=canvas.getContext("2d");
  const output=ctx.createImageData(canvas.width,canvas.height);
  warpReceipt(source,output,local);
  ctx.putImageData(output,0,0);
}

function drawPhoto(canvas,image,turn,crop,limit) {
  const width=turn%2 ? image.height : image.width;
  const height=turn%2 ? image.width : image.height;
  const w=(crop.right-crop.left)*width, h=(crop.bottom-crop.top)*height;
  const scale=Math.min(1,limit/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*scale));
  canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="white";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.scale(canvas.width/w,canvas.height/h);
  ctx.translate(width*(0.5-crop.left),height*(0.5-crop.top));
  ctx.rotate(turn*Math.PI/2);
  ctx.drawImage(image,-image.width/2,-image.height/2);
}

// Coordinates here are in screen pixels inside the visible part of the dialog.
function loupePosition(width,height,x,y) {
  const size=Math.min(128,width-16,height-16,Math.max(width,height)/2-52);
  const clamp=(n,limit)=>Math.max(8,Math.min(limit-size-8,n));
  const gap=44;
  const left=clamp(x-size/2,width), top=clamp(y-size/2,height);
  if (y>=size+gap+8) return {left,top:y-gap-size,size};
  if (width-x>=size+gap+8) return {left:x+gap,top,size};
  if (x>=size+gap+8) return {left:x-gap-size,top,size};
  return {left,top:clamp(y+gap,height),size};
}

function drawLoupe(canvas,image,turn,point,rect,size) {
  const w=turn%2 ? image.height : image.width;
  const h=turn%2 ? image.width : image.height;
  const ctx=canvas.getContext("2d");
  const scale=3*canvas.width/size;
  ctx.save();
  ctx.fillStyle="#40515b";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  ctx.translate(canvas.width/2,canvas.height/2);
  ctx.scale(scale*rect.width/w,scale*rect.height/h);
  ctx.translate(w*(0.5-point[0]),h*(0.5-point[1]));
  ctx.rotate(turn*Math.PI/2);
  ctx.drawImage(image,-image.width/2,-image.height/2);
  ctx.restore();
}

async function decodePhoto(photo) {
  if (typeof createImageBitmap==="function") {
    try { return await createImageBitmap(photo); } catch { /* Try the native image element. */ }
  }
  const image=new Image();
  const url=URL.createObjectURL(photo);
  try {
    image.src=url;
    await image.decode();
    return image;
  } finally { URL.revokeObjectURL(url); }
}

function receiptLuma(data,i) {
  return (77*data[i]+150*data[i+1]+29*data[i+2]+128)>>8;
}

// Reduce the convex hull of a bright connected region to four dominant corners.
function receiptHull(points) {
  const cross=([x,y],[a,b],[c,d])=>(a-x)*(d-y)-(b-y)*(c-x);
  function chain(list) {
    const out=[];
    for (const p of list) {
      while (out.length>1 && cross(out.at(-2),out.at(-1),p)<=0) out.pop();
      out.push(p);
    }
    out.pop();
    return out;
  }
  points.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  const hull=chain(points).concat(chain(points.reverse()));
  const boundary=hull.slice();
  while (hull.length>4) {
    const n=hull.length;
    let least=Infinity, remove=0;
    for (let i=0;i<n;i++) {
      const area=cross(hull[(i+n-1)%n],hull[i],hull[(i+1)%n]);
      if (area<least) { least=area; remove=i; }
    }
    hull.splice(remove,1);
  }
  if (hull.length!==4) return null;
  // Recover corners lost when several short edges meet at a rounded paper tip.
  for (let i=0;i<4;i++) {
    const before=hull[(i+3)%4], after=hull[(i+1)%4];
    for (const p of boundary) {
      if (cross(before,p,after)>cross(before,hull[i],after)) hull[i]=p;
    }
  }
  const first=hull.reduce((best,p,i)=>p[0]+p[1]<hull[best][0]+hull[best][1]?i:best,0);
  return hull.slice(first).concat(hull.slice(0,first));
}

function detectReceipt({width:w,height:h,data}) {
  if (Math.min(w,h)<40) return null;
  const count=w*h, gray=new Uint8Array(count), histogram=new Uint32Array(256);
  for (let i=0;i<count;i++) histogram[gray[i]=receiptLuma(data,i*4)]++;
  function percentile(target) {
    let n=0;
    for (let i=0;i<256;i++) if ((n+=histogram[i])>=count*target) return i;
  }
  const low=percentile(0.05), high=percentile(0.96);
  if (high-low<18) return null;
  const queue=new Int32Array(count), mask=new Uint8Array(count);
  let best=null, bestScore=0;
  function sample(x,y) {
    return gray[Math.min(h-1,Math.max(0,Math.round(y)))*w+Math.min(w-1,Math.max(0,Math.round(x)))];
  }
  function evaluate(size) {
    const min=new Int32Array(h).fill(w), max=new Int32Array(h).fill(-1);
    let border=0;
    for (let i=0;i<size;i++) {
      const p=queue[i], x=p%w, y=(p/w)|0;
      if (!x || !y || x===w-1 || y===h-1) border++;
      if (x<min[y]) min[y]=x;
      if (x>max[y]) max[y]=x;
    }
    if (border>0.04*(w+h)) return;
    const points=[];
    for (let y=0;y<h;y++) if (max[y]>=0) points.push([min[y],y],[max[y],y]);
    const quad=receiptHull(points);
    if (!quad) return;
    const normalized=quad.map(([x,y])=>[(x+0.5)/w,(y+0.5)/h]);
    if (!validCorners(normalized)) return;
    let area=0, matches=0;
    for (let i=0;i<4;i++) {
      const [x,y]=quad[i], [a,b]=quad[(i+1)%4];
      area+=(x*b-a*y)/2;
      const dx=a-x, dy=b-y, length=Math.hypot(dx,dy);
      const radius=Math.max(2,Math.min(w,h)*0.012);
      const nx=-dy*radius/length, ny=dx*radius/length;
      let hits=0;
      for (let j=1;j<=20;j++) {
        const px=x+dx*j/21, py=y+dy*j/21;
        if (sample(px+nx,py+ny)-sample(px-nx,py-ny)>12) hits++;
      }
      if (hits<11) return;
      matches+=hits;
    }
    if (area<count*0.07 || size/area<0.58 || size/area>1.16) return;
    const score=Math.sqrt(area)*matches;
    if (score>bestScore) { best=normalized; bestScore=score; }
  }
  // Several thresholds let dim and brightly lit receipts compete on edge evidence.
  for (const ratio of [0.5,0.3,0.72,0.88]) {
    const threshold=low+(high-low)*ratio;
    for (let i=0;i<count;i++) mask[i]=gray[i]>=threshold?1:0;
    for (let i=0;i<count;i++) {
      if (!mask[i]) continue;
      mask[i]=0; queue[0]=i;
      let size=1;
      for (let j=0;j<size;j++) {
        const p=queue[j], x=p%w;
        if (x && mask[p-1]) { mask[p-1]=0; queue[size++]=p-1; }
        if (x<w-1 && mask[p+1]) { mask[p+1]=0; queue[size++]=p+1; }
        if (p>=w && mask[p-w]) { mask[p-w]=0; queue[size++]=p-w; }
        if (p<count-w && mask[p+w]) { mask[p+w]=0; queue[size++]=p+w; }
      }
      if (size>count*0.05) evaluate(size);
    }
  }
  return best;
}

// Estimate paper tone locally and keep a soft transition for faint thermal print.
function enhanceDocument({width:w,height:h,data}) {
  const radius=Math.max(5,Math.round(Math.min(w,h)/32));
  const sums=new Uint32Array(w);
  function accumulate(y,sign) {
    for (let x=0;x<w;x++) sums[x]+=sign*receiptLuma(data,4*(y*w+x));
  }
  const history=new Uint8Array((radius+1)*w);
  for (let y=0;y<Math.min(h,radius);y++) accumulate(y,1);
  for (let y=0;y<h;y++) {
    const line=(y%(radius+1))*w;
    if (y>radius) for (let x=0;x<w;x++) sums[x]-=history[line+x];
    if (y+radius<h) accumulate(y+radius,1);
    const rows=Math.min(h,y+radius+1)-Math.max(0,y-radius);
    let total=0;
    for (let x=0;x<Math.min(w,radius);x++) total+=sums[x];
    for (let x=0;x<w;x++) {
      if (x>radius) total-=sums[x-radius-1];
      if (x+radius<w) total+=sums[x+radius];
      const i=4*(y*w+x);
      const light=history[line+x]=receiptLuma(data,i);
      const paper=total/(rows*(Math.min(w,x+radius+1)-Math.max(0,x-radius)));
      const ink=Math.min((light-35)*3,255+(light-paper+5)*6);
      data[i]=data[i+1]=data[i+2]=ink;
    }
  }
}

function applyDocument(canvas) {
  const ctx=canvas.getContext("2d");
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  enhanceDocument(pixels);
  ctx.putImageData(pixels,0,0);
}

async function photoPdf(photo,edit,parent,autoDetect=false) {
  const t=settingsText;
  const image=await decodePhoto(photo);
  try {
    if (!parent.open) return null;
    const full={left:0,top:0,right:1,bottom:1};
    let corners=receiptCorners(), turn=0, documentMode=false;
    if (edit) {
      const dialog=bankDialog(t("Prepare PDF","Valmistele PDF"));
      dialog.classList.add("photo-editor");
      const body=dialog.querySelector("div");
      body.innerHTML=`<div class="bank-tools">
          <label><input type="checkbox" data-perspective checked> ${t("Perspective correction","Perspektiivikorjaus")}</label>
          <span data-guide></span></div>
        <div class="crop-stage"><canvas></canvas><div class="crop-frame">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path fill-rule="evenodd" fill="rgba(0,0,0,.42)"></path>
            <polygon fill="none" stroke="#16e7a9" stroke-width="2" vector-effect="non-scaling-stroke"></polygon>
          </svg>
        </div></div>
        <div class="bank-tools" data-adjust></div>
        <div role="status" data-detection></div>
        <div class="bank-tools" data-actions></div>
        <small>${t("The original photo stays unchanged in File bank.","Alkuperäinen kuva säilyy tiedostopankissa.")}</small>`;
      const frame=body.querySelector(".crop-frame"), canvas=body.querySelector("canvas");
      const adjustments=body.querySelector("[data-adjust]");
      const detection=body.querySelector("[data-detection]");
      const perspective=body.querySelector("[data-perspective]");
      const guide=body.querySelector("[data-guide]"), actions=body.querySelector("[data-actions]");
      const handles=[];
      const loupe=document.createElement("div");
      loupe.className="crop-loupe";
      loupe.hidden=true;
      loupe.setAttribute("aria-hidden","true");
      loupe.innerHTML=`<canvas width="384" height="384"></canvas>
        <svg viewBox="0 0 100 100"><path d="M28 50H47 M53 50H72 M50 28V47 M50 53V72" stroke="white" stroke-width="3"/>
        <path d="M28 50H47 M53 50H72 M50 28V47 M50 53V72" stroke="#b31829" stroke-width="1.5"/></svg>`;
      dialog.append(loupe);
      const zoomCanvas=loupe.querySelector("canvas");
      let dragId=null;
      function magnify(event,i,rect) {
        const bounds=dialog.getBoundingClientRect();
        const zoom=bounds.width/dialog.offsetWidth;
        const x=bounds.left+dialog.clientLeft*zoom, y=bounds.top+dialog.clientTop*zoom;
        const {left,top,size}=loupePosition(dialog.clientWidth*zoom,dialog.clientHeight*zoom,
          event.clientX-x,event.clientY-y);
        if (size<=0) return;
        Object.assign(loupe.style,{left:left/zoom+dialog.scrollLeft+"px",top:top/zoom+dialog.scrollTop+"px",
          width:size/zoom+"px",height:size/zoom+"px"});
        zoomCanvas.style.filter=canvas.style.filter;
        drawLoupe(zoomCanvas,image,turn,corners[i],rect,size);
        loupe.hidden=false;
      }
      const names=[t("top left","vasen yläkulma"),t("top right","oikea yläkulma"),
        t("bottom right","oikea alakulma"),t("bottom left","vasen alakulma")];
      let active=0, preview=false;
      const clamp=n=>Math.max(0,Math.min(1,n));
      function position() {
        const path=corners.map(([x,y])=>`${100*x},${100*y}`).join(" ");
        frame.querySelector("polygon").setAttribute("points",path);
        frame.querySelector("path").setAttribute("d",`M0 0H100V100H0Z M${path}Z`);
        handles.forEach((button,i)=>{
          button.style.left=corners[i][0]*100+"%";
          button.style.top=corners[i][1]*100+"%";
          button.classList.toggle("current",i===active);
        });
        guide.textContent=t("Tap or drag","Napauta tai vedä")+" · "+(active+1)+"/4 "+names[active];
      }
      function paint() {
        if (preview) straightenReceipt(canvas,image,turn,corners,1200);
        else drawPhoto(canvas,image,turn,full,1200);
        frame.parentElement.style.width=`min(100%, ${49*canvas.width/canvas.height}vh, ${canvas.width}px)`;
        if (documentMode) applyDocument(canvas);
        frame.hidden=preview;
        perspective.disabled=preview;
        toggle.textContent=preview?t("Adjust corners","Säädä kulmia"):t("Preview","Esikatsele");
        position();
        if (preview) guide.textContent=t("PDF preview","PDF-esikatselu");
      }
      function move(i,x,y) {
        const next=corners.map(p=>[...p]);
        next[i]=[clamp(x),clamp(y)];
        if (!perspective.checked) {
          next[i^1][1]=next[i][1];
          next[3-i][0]=next[i][0];
        }
        if (!validCorners(next)) {
          guide.textContent=t("Keep corners in clockwise order.","Pidä kulmat myötäpäiväisessä järjestyksessä.");
          return false;
        }
        detection.textContent="";
        corners=next;
        position();
        return true;
      }
      frame.onclick=e=>{
        if (e.target!==frame) return;
        const rect=canvas.getBoundingClientRect();
        if (move(active,(e.clientX-rect.left)/rect.width,(e.clientY-rect.top)/rect.height)) {
          active=(active+1)%4;
          position();
        }
      };
      names.forEach((name,i)=>{
        const handle=document.createElement("button");
        handle.type="button";
        handle.textContent=String(i+1);
        handle.setAttribute("aria-label",name);
        handle.onpointerdown=e=>{
          if (dragId!==null || e.button!==0) return;
          e.preventDefault();
          active=i;
          position();
          handle.setPointerCapture(e.pointerId);
          dragId=e.pointerId;
          const rect=canvas.getBoundingClientRect();
          const [x,y]=corners[i];
          magnify(e,i,rect);
          handle.onpointermove=p=>{
            if (p.pointerId===dragId && handle.hasPointerCapture(p.pointerId)) {
              move(i,x+(p.clientX-e.clientX)/rect.width,y+(p.clientY-e.clientY)/rect.height);
              magnify(p,i,rect);
            }
          };
        };
        handle.onpointerup=handle.onpointercancel=handle.onlostpointercapture=e=>{
          if (dragId!==e.pointerId) return;
          handle.onpointermove=null;
          dragId=null;
          loupe.hidden=true;
        };
        handle.onkeydown=e=>{
          if (!e.key.startsWith("Arrow")) return;
          e.preventDefault();
          active=i;
          const [x,y]=corners[i];
          move(i,x+(e.key==="ArrowLeft"?-1:e.key==="ArrowRight"?1:0)/canvas.width,
            y+(e.key==="ArrowUp"?-1:e.key==="ArrowDown"?1:0)/canvas.height);
        };
        frame.append(handle);
        handles.push(handle);
      });
      perspective.onchange=()=>{
        if (!perspective.checked) {
          const xs=corners.map(p=>p[0]),ys=corners.map(p=>p[1]);
          corners=receiptCorners().map(([x,y])=>[x?Math.max(...xs):Math.min(...xs),y?Math.max(...ys):Math.min(...ys)]);
        }
        active=0;
        position();
      };
      function detect() {
        const sample=document.createElement("canvas");
        drawPhoto(sample,image,turn,full,480);
        const pixels=sample.getContext("2d").getImageData(0,0,sample.width,sample.height);
        const result=detectReceipt(pixels);
        if (!result) {
          detection.textContent=t("No clear outline. Adjust the corners manually.",
            "Reunat eivät erottuneet. Aseta kulmat käsin.");
          return;
        }
        active=0;
        corners=result;
        perspective.checked=true;
        preview=false;
        detection.textContent=t("Check the suggested corners before saving.",
          "Tarkista ehdotetut kulmat ennen tallennusta.");
      }
      bankButton(adjustments,t("Detect corners","Tunnista kulmat"),()=>{detect();paint();});
      const effect=bankButton(adjustments,t("Document","Dokumentti"),()=>{
        documentMode=!documentMode;
        effect.setAttribute("aria-pressed",String(documentMode));
        paint();
      });
      effect.setAttribute("aria-pressed","false");
      bankButton(actions,t("Rotate 90°","Käännä 90°"),()=>{
        turn=(turn+1)%4; corners=rotateCorners(corners); active=0; paint();
      });
      bankButton(actions,t("Reset","Palauta"),()=>{
        turn=0; corners=receiptCorners(); active=0; preview=false;
        documentMode=false;
        effect.setAttribute("aria-pressed","false");
        detection.textContent="";
        paint();
      });
      const toggle=bankButton(actions,"",()=>{preview=!preview;paint();});
      bankButton(actions,t("Photo only","Vain kuva"),()=>dialog.close());
      bankButton(actions,t("Create PDF","Luo PDF"),()=>dialog.close("pdf"));
      if (autoDetect) detect();
      paint();
      await new Promise(resolve=>dialog.addEventListener("close",resolve,{once:true}));
      if (dialog.returnValue!=="pdf" || !parent.open) return null;
    }
    const canvas=document.createElement("canvas");
    straightenReceipt(canvas,image,turn,corners,3600);
    if (documentMode) applyDocument(canvas);
    const jpg=await new Promise(resolve=>canvas.toBlob(resolve,"image/jpeg",0.94));
    if (!jpg) throw new Error("PDF conversion failed.");
    return jpegPdf(await jpg.arrayBuffer(),canvas.width,canvas.height);
  } finally { image.close?.(); }
}

async function sendBankFile(file,folder,title) {
  if (file.size>25*1024*1024) throw new Error(settingsText("Maximum 25 MiB per file.","Enintään 25 MiB tiedostoa kohti."));
  const response=await bankFetch("/api/files?folder="+folder,{method:"POST",body:file,
    headers:{"X-File-Title":encodeURIComponent(title.slice(0,255))}});
  return response.json();
}

// Native capture owns its flash settings. Offer an in-page camera as well
// when the browser understands the torch constraint.
async function bankCameraPhoto(parent) {
  const t = settingsText;
  const dialog = document.createElement("dialog");
  dialog.className = "scan-dialog";
  dialog.innerHTML = `<header><h2>${t("Camera", "Kamera")}</h2>
    <button type="button" data-close aria-label="${t("Close", "Sulje")}">×</button></header>
    <video autoplay muted playsinline></video><canvas hidden></canvas>
    <button type="button" data-light hidden></button><p role="status"></p>
    <div class="scan-sources">
      <button type="button" data-take disabled>${t("Take photo", "Ota kuva")}</button>
      <button type="button" data-save hidden>${t("Save photo", "Tallenna kuva")}</button>
    </div>`;
  document.body.append(dialog);
  const find = selector => dialog.querySelector(selector);
  const video = find("video"), light = find("[data-light]"), canvas = find("canvas");
  const status = find("[role=status]"), take = find("[data-take]"), save = find("[data-save]");
  const cancel = () => dialog.close();
  find("[data-close]").onclick = cancel;
  parent.addEventListener("close", cancel);
  dialog.showModal();
  const closed = new Promise(resolve => dialog.onclose = resolve);
  async function start() {
    status.textContent = t("Starting camera…", "Kamera käynnistyy…");
    canvas.hidden = save.hidden = true;
    take.disabled = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 3840 } },
      });
      if (!dialog.open) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      video.srcObject = stream;
      video.hidden = false;
      await video.play();
      if (!dialog.open) return;
      bindCameraLight(video, light, status);
      status.textContent = light.hidden ? t("Light unavailable on this camera.", "Tämän kameran valoa ei voi ohjata.") : "";
      take.textContent = t("Take photo", "Ota kuva");
      take.disabled = false;
      take.onclick = () => {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        canvas.getContext("2d").drawImage(video, 0, 0);
        stopCamera(video, light);
        status.textContent = "";
        canvas.hidden = save.hidden = false;
        take.textContent = t("Retake", "Ota uusi");
        take.onclick = start;
      };
    } catch {
      stopCamera(video, light);
      status.textContent = t("Camera unavailable. Try the phone camera.", "Kamera ei ole käytettävissä. Kokeile puhelimen kameraa.");
    }
  }
  save.onclick = () => dialog.close("save");
  start();
  await closed;
  parent.removeEventListener("close", cancel);
  stopCamera(video, light);
  dialog.remove();
  if (dialog.returnValue !== "save" || !parent.open) return null;
  const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/jpeg", 0.96));
  if (!blob) throw new Error(t("Photo failed.", "Kuvaus epäonnistui."));
  return new File([blob], "photo-" + Date.now() + ".jpg", { type: blob.type });
}

function filePicker(parent,folder,added,detectDocument=false) {
  const t=settingsText;
  const box=document.createElement("div");
  box.className="span-2";
  box.innerHTML=`<div class="bank-tools">
    <input type="file" accept="${bankTypes}" multiple hidden>
    <input type="file" accept="image/*" capture="environment" hidden>
    </div><label class="bank-pick"><input type="checkbox" checked>
    ${t("Keep photos and also create PDF copies","Säilytä kuvat ja luo myös PDF-kopiot")}</label>
    <label class="bank-pick"><input type="checkbox" checked>
    ${t("Crop and adjust before creating PDF","Rajaa ja säädä ennen PDF:n luontia")}</label>
    <p role="status">${t("PDF, JPEG, PNG, HEIC, HEIF, AVIF or WebP · 25 MiB each. Originals are stored before editing.",
      "PDF, JPEG, PNG, HEIC, HEIF, AVIF tai WebP · 25 MiB/kpl. Alkuperäinen tallentuu ennen muokkausta.")}</p>`;
  parent.append(box);
  const tools=box.firstElementChild;
  const progress=box.querySelector("p");
  const [files,camera]=tools.querySelectorAll("input");
  const [pdfOption,editOption]=box.querySelectorAll("[type=checkbox]");
  pdfOption.onchange=()=>{editOption.disabled=!pdfOption.checked;};
  bankButton(tools,t("Choose files","Valitse tiedostoja"),()=>files.click());
  bankButton(tools,t("Take photo","Ota kuva"),()=>camera.click());
  if (navigator.mediaDevices?.getSupportedConstraints?.().torch) {
    bankButton(tools,t("Browser camera","Selainkamera"),async()=>{
      const dialog=box.closest("dialog");
      const token=state.accessToken;
      const file=await bankCameraPhoto(dialog);
      if (file && dialog.open && state.accessToken===token) await saveItems([file]);
    });
  }
  for (const input of [files,camera]) input.onchange=async()=>{
    if (!input.files.length) return;
    const items=[...input.files];
    input.value="";
    await saveItems(items);
  };
  async function saveItems(items) {
    const makePdf=pdfOption.checked, edit=editOption.checked;
    const token=state.accessToken;
    const dialog=box.closest("dialog");
    const buttons=dialog.querySelectorAll("button");
    buttons.forEach(b=>b.disabled=true);
    const category=folder();
    let count=0;
    const warnings=[];
    progress.classList.remove("upload-warning");
    try {
      for (const file of items) {
        if (!dialog.open || state.accessToken!==token) return;
        progress.textContent=t("Saving…","Tallennetaan…");
        const original=await sendBankFile(file,category,file.name);
        added(original);
        count++;
        if (makePdf && original.mime_type.startsWith("image/")) {
          let pdf;
          try { pdf=await photoPdf(file,edit,dialog,detectDocument || category==="receipts"); }
          catch {
            warnings.push(t("Original saved. PDF creation failed in this browser. Try a JPEG photo.",
              "Alkuperäinen tallennettu. PDF:n luonti ei onnistunut tässä selaimessa. Kokeile JPEG-kuvaa.")
              +" ("+original.mime_type+")");
            continue;
          }
          if (!pdf) continue;
          if (!dialog.open || state.accessToken!==token) return;
          added(await sendBankFile(pdf,category,file.name.replace(/\.[^.]+$/,"")+".pdf"));
          count++;
        }
      }
      progress.textContent=[t("Ready","Valmis")+" · "+count,...warnings].join(" ");
      progress.classList.toggle("upload-warning",warnings.length>0);
    } catch (e) {
      progress.classList.add("upload-warning");
      progress.textContent=[t("Saved","Tallennettu")+" · "+count,...warnings,e.message].join(" ");
    }
    finally { buttons.forEach(b=>b.disabled=false); }
  }
}

function eventLabel(event) {
  return [event.day_value,event.title,orderMoney(event.amount_minor ?? (event.amount==null?null:Math.round(event.amount*100)),event.currency),"#"+event.id].filter(Boolean).join(" · ");
}

async function changeReceipt(event,receiptId) {
  await api(`/api/finance/events/${event.id}/receipt`,{method:"PUT",
    body:JSON.stringify({receipt_id:receiptId,previous_id:event.receipt_id || null})});
  event.receipt_id=receiptId;
}

function addDocButtons(parent,docs,ids) {
  for (const id of ids) {
    const doc=docs.find(d=>d.id===id);
    if (doc) bankButton(parent,doc.mime_type.split("/")[1].toUpperCase()+" · "+doc.title,()=>previewFile(doc));
  }
}
function receiptEditor(docs,events,saved,receipt=null,initialDoc=null,preselect=false,expenseDraft=null) {
  const t=settingsText;
  const dialog=bankDialog(receipt ? t("Edit receipt","Muokkaa kuittia") : t("Add receipt","Lisää kuitti"));
  const body=dialog.querySelector("div");
  const form=document.createElement("form");
  form.className="editor-form";
  body.append(form);
  form.innerHTML=`<label>${t("Store or title","Kauppa tai otsikko")}<input name="label" maxlength="255"></label>
    <label>${t("Receipt date","Kuitin päiväys")}<input type="date" name="issued"></label>
    <div class="span-2" data-upload></div>
    <details class="span-2"><summary>${t("Choose from File bank","Valitse tiedostopankista")}</summary>
      <input type="search" placeholder="${t("Filter files","Hae tiedostoja")}"><div class="bank-choices"></div></details>
    <div class="span-2" data-selected></div>
    <label class="span-2">${t("Link to transaction","Liitä tapahtumaan")}<select name="event"></select></label>
    <button type="submit">${expenseDraft ? t("Attach to expense","Liitä kuluun") : t("Save receipt","Tallenna kuitti")}</button>`;
  const f=form.elements;
  f.label.value=receipt?.title || expenseDraft?.title || "";
  f.issued.value=receipt?.issued_on || expenseDraft?.issued_on || "";
  if (expenseDraft) {
    f.event.parentElement.hidden=true;
    const hint=document.createElement("p");
    hint.className="span-2 muted";
    hint.textContent=t("The receipt is saved with the expense. Uploaded files stay in File bank even if you cancel.",
      "Kuitti tallentuu kulun mukana. Ladatut tiedostot jäävät tiedostopankkiin myös peruttaessa.");
    form.prepend(hint);
  }
  f.event.add(new Option(t("Link later","Liitä myöhemmin"),""));
  for (const e of events.filter(e=>!e.receipt_id)) f.event.add(new Option(eventLabel(e),e.id));
  if (preselect && events.length===1 && !events[0].receipt_id) f.event.value=events[0].id;
  const chosen=new Set(receipt?.document_ids || expenseDraft?.document_ids || (initialDoc?[initialDoc.id]:[]));
  const filter=form.querySelector("[type=search]");
  const selected=form.querySelector("[data-selected]");
  const list=form.querySelector(".bank-choices");
  function paint() {
    list.replaceChildren();
    selected.replaceChildren();
    for (const doc of docs) {
      if (chosen.has(doc.id)) {
        const line=document.createElement("div");
        line.className="bank-tools";
        addDocButtons(line,docs,[doc.id]);
        bankButton(line,t("Remove from receipt","Irrota kuitista"),()=>{chosen.delete(doc.id);paint();});
        selected.append(line);
      } else if (doc.title.toLocaleLowerCase().includes(filter.value.toLocaleLowerCase())) {
        bankButton(list,"+ "+doc.title,()=>{chosen.add(doc.id);paint();});
      }
    }
  }
  filePicker(form.querySelector("[data-upload]"),()=>"receipts",doc=>{
    if (!docs.some(d=>d.id===doc.id)) docs.unshift(doc);
    chosen.add(doc.id);
    paint();
  });
  filter.oninput=paint;
  paint();
  let saving=false;
  form.onsubmit=async ev=>{
    ev.preventDefault();
    if (saving || form.querySelector("[type=submit]").disabled) return;
    const error=dialog.querySelector("[role=alert]");
    if (!chosen.size) { error.textContent=t("Choose a file.","Valitse tiedosto."); return; }
    if (chosen.size>30) { error.textContent=t("Select up to 30 files.","Valitse enintään 30 tiedostoa."); return; }
    const payload={document_ids:[...chosen],title:f.label.value.trim() || docs.find(d=>chosen.has(d.id))?.title || "Receipt",
      issued_on:f.issued.value || null};
    if (expenseDraft) {
      dialog.close();
      saved(payload);
      return;
    }
    payload.event_id=Number(f.event.value)||null;
    saving=true;
    try {
      const result=await api(receipt ? receiptPath+"/"+receipt.id : receiptPath,
        {method:receipt?"PUT":"POST",body:JSON.stringify(payload)});
      dialog.close();
      saved(result.id,payload.event_id);
    } catch (e) { saving=false; error.textContent=e.message; }
  };
}

async function receiptForEvent(event,draw) {
  const t=settingsText;
  const [docs,receipts]=await Promise.all([api("/api/files"),api(receiptPath)]);
  const dialog=bankDialog(eventLabel(event));
  const box=dialog.querySelector("div");
  const current=receipts.find(r=>r.id===event.receipt_id);
  if (current) {
    const title=document.createElement("h3");
    title.textContent=current.title;
    box.append(title);
    addDocButtons(box,docs,current.document_ids);
  }
  const select=document.createElement("select");
  box.className="bank-tools";
  box.append(select);
  select.add(new Option(t("No receipt","Ei kuittia"),""));
  for (const r of receipts) select.add(new Option([r.ref,r.issued_on,r.title].filter(Boolean).join(" · "),r.id));
  select.value=event.receipt_id || "";
  bankButton(box,t("Save link","Tallenna liitos"),async()=>{
    const next=Number(select.value)||null;
    if (next!==event.receipt_id) await changeReceipt(event,next);
    dialog.close();
    draw();
  });
  if (!event.receipt_id) bankButton(box,t("New receipt","Uusi kuitti"),()=>{
    dialog.close();
    receiptEditor(docs,[event],(id,linked)=>{if(linked)event.receipt_id=id;draw();},null,null,true);
  });
}

async function documentLinkDialog(doc,refresh) {
  const t=settingsText;
  const {projects}=await api(expensePath+"/options");
  const dialog=bankDialog(doc.title);
  const box=dialog.querySelector("div");
  box.className="bank-tools";
  const select=document.createElement("select");
  box.append(select);
  for (const [kind,rows,label] of [["project",projects,t("Project","Projekti")],["product",state.products,t("Product","Tuote")]]) {
    for (const r of rows) select.add(new Option(`${label} · ${r.name} · ${r.public_id || r.id}`,kind+"-"+r.id));
  }
  if (!select.value) {box.textContent=t("No projects or products.","Ei projekteja tai tuotteita.");return;}
  bankButton(box,t("Link","Liitä"),async()=>{
    const [kind,id]=select.value.split("-");
    await api(`/api/files/${doc.id}/links`,{method:"POST",body:JSON.stringify({kind,target_id:Number(id)})});
    dialog.close();
    refresh();
  });
}

async function renderBank(receiptMode) {
  const t=settingsText;
  const panel=document.createElement("section");
  panel.className="panel order-panel";
  contentGrid.replaceChildren(panel);
  const title=receiptMode ? financeTabLabel("receipts") : t("File bank","Tiedostopankki");
  panel.innerHTML=`<header><h2>${title}</h2><div class="bank-tools"></div></header>
    <div class="bank-tools"><input type="search" placeholder="${t("Search","Haku")}"><select></select><span role="status"></span></div>
    <div data-list></div>`;
  const tools=panel.querySelector("header div");
  const search=panel.querySelector("input");
  const filter=panel.querySelector("select");
  const list=panel.querySelector("[data-list]");
  const status=panel.querySelector("[role=status]");
  filter.add(new Option(t("All","Kaikki"),""));
  if (receiptMode) {
    filter.add(new Option(t("Linked","Liitetyt"),"linked"));
    filter.add(new Option(t("Unlinked","Liittämättömät"),"unlinked"));
  } else for (const folder of bankFolders) filter.add(new Option(folder,folder));
  let docs=[], receipts=[], events=[];
  function draw() {
    list.replaceChildren();
    const q=search.value.toLocaleLowerCase();
    for (const r of receiptMode?receipts:docs) {
      const type=receiptMode?(r.event_ids.length?"linked":"unlinked"):r.folder;
      if (filter.value && filter.value!==type) continue;
      const linked=receiptMode?events.filter(e=>r.event_ids.includes(e.id)):[];
      const info=receiptMode?[r.ref || "#"+r.id,r.issued_on,...linked.map(eventLabel),
        linked.length?"":t("Unlinked","Liittämätön")]:
        [r.ref || "#"+r.id,r.folder,r.created_at,Math.ceil(r.size_bytes/1024)+" KiB",...r.targets];
      if (![r.title,...info].join(" ").toLocaleLowerCase().includes(q)) continue;
      const line=document.createElement("div");
      line.className="bank-row";
      line.innerHTML="<div><strong></strong><small></small></div>";
      line.querySelector("strong").textContent=r.title;
      line.querySelector("small").textContent=info.filter(Boolean).join(" · ");
      if (receiptMode) {
        bankButton(line,t("Edit / link","Muokkaa / liitä"),()=>receiptEditor(docs,events,refresh,r));
        for (const event of linked) bankButton(line,t("Unlink #","Irrota #")+event.id,async()=>{
          await changeReceipt(event,null);
          await refresh();
        });
        const files=document.createElement("div");
        files.className="bank-tools";
        files.style.width="100%";
        line.append(files);
        addDocButtons(files,docs,r.document_ids);
      } else {
        bankButton(line,t("Open","Avaa"),()=>previewFile(r));
        bankButton(line,t("Link","Liitä"),()=>documentLinkDialog(r,refresh));
        bankButton(line,t("Create receipt","Luo kuitti"),async()=>{
          const transactions=await api("/api/finance/transactions");
          receiptEditor(docs,transactions,refresh,null,r);
        });
      }
      list.append(line);
    }
    status.textContent=String(list.children.length)+" / "+(receiptMode?receipts:docs).length;
  }
  async function refresh() {
    status.textContent=t("Loading…","Ladataan…");
    try {
      [docs,receipts,events]=await Promise.all([api("/api/files"),receiptMode?api(receiptPath):[],
        receiptMode?api("/api/finance/transactions"):[]]);
      draw();
    } catch(e) {status.textContent=e.message;}
  }
  search.oninput=filter.onchange=draw;
  await refresh();
  if (receiptMode) {
    bankButton(tools,t("+ Add receipt","+ Lisää kuitti"),()=>receiptEditor(docs,events,refresh));
    bankButton(tools,t("File bank","Tiedostopankki"),()=>switchView("files"));
  } else {
    bankButton(tools,t("+ Add files","+ Lisää tiedostoja"),()=>{
      const dialog=bankDialog(t("Add files","Lisää tiedostoja"));
      const body=dialog.querySelector("div");
      body.className="editor-form";
      const folder=document.createElement("select");
      for (const key of bankFolders) folder.add(new Option(key,key));
      folder.value=filter.value||"documents";
      body.append(folder);
      filePicker(body,()=>folder.value,doc=>{
        const p=document.createElement("p");
        p.textContent=doc.title;
        body.append(p);
      });
      dialog.addEventListener("close",refresh,{once:true});
    });
    bankButton(tools,financeTabLabel("receipts"),()=>switchView("finance","receipts"));
  }
}
