/* ═══════════ Словик: запись .xlsx без библиотек ═══════════
   Стили, объединённые ячейки, закреплённая шапка, картинка-логотип, цветовая шкала.
   Использование: const bk=XL.book(); const sh=bk.sheet("Класс"); sh.set(0,0,"текст",{b:1}); XL.download(await bk.build(logoBytes),"файл.xlsx"); */
const XL=(()=>{
const esc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
const colL=n=>{let s="";n++;while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26;}return s;};
const ref=(r,c)=>colL(c)+(r+1);
const HEAD='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS="http://schemas.openxmlformats.org/spreadsheetml/2006/main",RNS="http://schemas.openxmlformats.org/officeDocument/2006/relationships";

/* ── стили ── */
function Styles(){
  const fonts=['<font><sz val="11"/><color rgb="FF2B2B2B"/><name val="Calibri"/><family val="2"/></font>'];
  const fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'];
  const borders=['<border><left/><right/><top/><bottom/><diagonal/></border>'];
  const fmts=[],xfs=['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'],memo=new Map();
  const add=(a,x)=>{let i=a.indexOf(x);if(i<0)i=a.push(x)-1;return i;};
  const side=(n,b)=>b?`<${n} style="${b[0]}"><color rgb="FF${b[1]}"/></${n}>`:`<${n}/>`;
  function get(o){
    o=o||{};const k=JSON.stringify(o);if(memo.has(k))return memo.get(k);
    const f=add(fonts,`<font>${o.b?"<b/>":""}${o.i?"<i/>":""}<sz val="${o.sz||11}"/><color rgb="FF${o.c||"2B2B2B"}"/><name val="Calibri"/><family val="2"/></font>`);
    const fl=o.bg?add(fills,`<fill><patternFill patternType="solid"><fgColor rgb="FF${o.bg}"/><bgColor indexed="64"/></patternFill></fill>`):0;
    const bd=(o.bl||o.br||o.bt||o.bb)?add(borders,`<border>${side("left",o.bl)}${side("right",o.br)}${side("top",o.bt)}${side("bottom",o.bb)}<diagonal/></border>`):0;
    let nf=0;if(o.fmt==="0%")nf=9;else if(o.fmt==="0")nf=1;else if(o.fmt){let i=fmts.indexOf(o.fmt);if(i<0)i=fmts.push(o.fmt)-1;nf=164+i;}
    const h=o.h||(o.ind?"left":"");
    const al=(h||o.v||o.wrap)?`<alignment${h?` horizontal="${h}"`:""} vertical="${o.v||"center"}"${o.wrap?' wrapText="1"':""}${o.ind?` indent="${o.ind}"`:""}/>`:"";
    const x=`<xf numFmtId="${nf}" fontId="${f}" fillId="${fl}" borderId="${bd}" xfId="0" applyFont="1" applyFill="1" applyBorder="1"${nf?' applyNumberFormat="1"':""}${al?` applyAlignment="1">${al}</xf>`:"/>"}`;
    const i=xfs.push(x)-1;memo.set(k,i);return i;
  }
  const xml=()=>`${HEAD}<styleSheet xmlns="${NS}">`+
    (fmts.length?`<numFmts count="${fmts.length}">${fmts.map((f,i)=>`<numFmt numFmtId="${164+i}" formatCode="${esc(f)}"/>`).join("")}</numFmts>`:"")+
    `<fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders>`+
    `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfs.length}">${xfs.join("")}</cellXfs>`+
    `<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return {get,xml};
}

/* ── лист ── */
function Sheet(name,st){
  const sh={name,cells:new Map(),rowH:{},cols:[],merges:[],cf:[],freeze:null,logo:null,tab:"4FA83B",landscape:true,
    set(r,c,v,s){sh.cells.set(r+","+c,{r,c,v,s:st.get(s)});return sh;},
    band(r,c1,c2,v,s){sh.set(r,c1,v,s);for(let c=c1+1;c<=c2;c++)sh.set(r,c,null,s);if(c2>c1)sh.merges.push(ref(r,c1)+":"+ref(r,c2));return sh;},
    fillRow(r,c1,c2,s){for(let c=c1;c<=c2;c++)if(!sh.cells.has(r+","+c))sh.set(r,c,null,s);return sh;},
    xml(){
      const rows=new Map();let maxR=0,maxC=0;
      for(const x of sh.cells.values()){if(!rows.has(x.r))rows.set(x.r,[]);rows.get(x.r).push(x);maxR=Math.max(maxR,x.r);maxC=Math.max(maxC,x.c);}
      for(const r of Object.keys(sh.rowH))if(!rows.has(+r))rows.set(+r,[]);
      const data=[...rows.keys()].sort((a,b)=>a-b).map(r=>{
        const cs=rows.get(r).sort((a,b)=>a.c-b.c).map(x=>{
          const a=ref(x.r,x.c);
          if(x.v==null||x.v==="")return `<c r="${a}" s="${x.s}"/>`;
          if(typeof x.v==="number"&&isFinite(x.v))return `<c r="${a}" s="${x.s}"><v>${x.v}</v></c>`;
          return `<c r="${a}" s="${x.s}" t="inlineStr"><is><t xml:space="preserve">${esc(x.v)}</t></is></c>`;
        }).join("");
        const h=sh.rowH[r];return `<row r="${r+1}"${h?` ht="${h}" customHeight="1"`:""}>${cs}</row>`;
      }).join("");
      const pane=sh.freeze?`<pane${sh.freeze.x?` xSplit="${sh.freeze.x}"`:""}${sh.freeze.y?` ySplit="${sh.freeze.y}"`:""} topLeftCell="${ref(sh.freeze.y||0,sh.freeze.x||0)}" activePane="${sh.freeze.x&&sh.freeze.y?"bottomRight":sh.freeze.y?"bottomLeft":"topRight"}" state="frozen"/>`:"";
      const cols=sh.cols.length?`<cols>${sh.cols.map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join("")}</cols>`:"";
      const cf=sh.cf.map((x,i)=>`<conditionalFormatting sqref="${x.ref}"><cfRule type="colorScale" priority="${i+1}"><colorScale><cfvo type="num" val="0"/><cfvo type="num" val="0.6"/><cfvo type="num" val="1"/><color rgb="FFF3B4A2"/><color rgb="FFFBE9A8"/><color rgb="FFB6DFA2"/></colorScale></cfRule></conditionalFormatting>`).join("");
      return `${HEAD}<worksheet xmlns="${NS}" xmlns:r="${RNS}"><sheetPr><tabColor rgb="FF${sh.tab}"/><pageSetUpPr fitToPage="1"/></sheetPr>`+
        `<dimension ref="A1:${ref(maxR,maxC)}"/><sheetViews><sheetView showGridLines="0" workbookViewId="0"${sh.first?' tabSelected="1"':""}>${pane}</sheetView></sheetViews>`+
        `<sheetFormatPr defaultRowHeight="18"/>${cols}<sheetData>${data}</sheetData>`+
        (sh.merges.length?`<mergeCells count="${sh.merges.length}">${sh.merges.map(m=>`<mergeCell ref="${m}"/>`).join("")}</mergeCells>`:"")+cf+
        `<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${sh.landscape?"landscape":"portrait"}" fitToWidth="1" fitToHeight="0"/>`+
        `<headerFooter><oddFooter>&amp;LСловик&amp;RСтраница &amp;P из &amp;N</oddFooter></headerFooter>`+(sh.logo?`<drawing r:id="rId1"/>`:"")+`</worksheet>`;
    }};
  return sh;
}
const EMU=9525;
function drawingXml(l){
  return `${HEAD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">`+
   `<xdr:oneCellAnchor><xdr:from><xdr:col>${l.col}</xdr:col><xdr:colOff>${(l.dx||0)*EMU}</xdr:colOff><xdr:row>${l.row}</xdr:row><xdr:rowOff>${(l.dy||0)*EMU}</xdr:rowOff></xdr:from><xdr:ext cx="${l.w*EMU}" cy="${l.h*EMU}"/>`+
   `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Логотип" descr="Словик"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>`+
   `<xdr:blipFill><a:blip xmlns:r="${RNS}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`+
   `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${l.w*EMU}" cy="${l.h*EMU}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>`;
}

/* ── zip без сжатия ── */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
const crc32=u=>{let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xFFFFFFFF)>>>0;};
function zip(files){
  const enc=new TextEncoder(),d=new Date();
  const tm=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dt=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  const parts=[],cen=[];let off=0;
  for(const f of files){
    const nm=enc.encode(f.n),data=f.d,crc=crc32(data);
    const lh=new DataView(new ArrayBuffer(30));
    lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,0x0800,true);lh.setUint16(8,0,true);lh.setUint16(10,tm,true);lh.setUint16(12,dt,true);
    lh.setUint32(14,crc,true);lh.setUint32(18,data.length,true);lh.setUint32(22,data.length,true);lh.setUint16(26,nm.length,true);lh.setUint16(28,0,true);
    parts.push(new Uint8Array(lh.buffer),nm,data);
    const ch=new DataView(new ArrayBuffer(46));
    ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,0x0800,true);ch.setUint16(10,0,true);ch.setUint16(12,tm,true);ch.setUint16(14,dt,true);
    ch.setUint32(16,crc,true);ch.setUint32(20,data.length,true);ch.setUint32(24,data.length,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,off,true);
    cen.push(new Uint8Array(ch.buffer),nm);
    off+=30+nm.length+data.length;
  }
  const cs=cen.reduce((a,b)=>a+b.length,0),end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,cs,true);end.setUint32(16,off,true);
  return new Blob([...parts,...cen,new Uint8Array(end.buffer)],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

function book(meta){
  const st=Styles(),sheets=[];meta=meta||{};
  const bk={st,sheet(name){const s=Sheet(name,st);s.first=!sheets.length;sheets.push(s);return s;},
    build(logoBytes){
      const enc=new TextEncoder(),T=s=>enc.encode(s),files=[];
      const hasLogo=!!logoBytes&&sheets.some(s=>s.logo);
      const withLogo=sheets.filter(s=>s.logo&&hasLogo);
      files.push({n:"[Content_Types].xml",d:T(`${HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${hasLogo?'<Default Extension="png" ContentType="image/png"/>':""}`+
        `<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>`+
        sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")+
        withLogo.map(s=>`<Override PartName="/xl/drawings/drawing${sheets.indexOf(s)+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`).join("")+
        `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`)});
      files.push({n:"_rels/.rels",d:T(`${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RNS}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${RNS}/extended-properties" Target="docProps/app.xml"/></Relationships>`)});
      files.push({n:"docProps/core.xml",d:T(`${HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(meta.title||"Словик")}</dc:title><dc:creator>Словик</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/,"Z")}</dcterms:created></cp:coreProperties>`)});
      files.push({n:"docProps/app.xml",d:T(`${HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Словик</Application></Properties>`)});
      files.push({n:"xl/workbook.xml",d:T(`${HEAD}<workbook xmlns="${NS}" xmlns:r="${RNS}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="16000"/></bookViews><sheets>${sheets.map((s,i)=>`<sheet name="${esc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join("")}</sheets></workbook>`)});
      files.push({n:"xl/_rels/workbook.xml.rels",d:T(`${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${RNS}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join("")}<Relationship Id="rId${sheets.length+1}" Type="${RNS}/styles" Target="styles.xml"/></Relationships>`)});
      files.push({n:"xl/styles.xml",d:T(st.xml())});
      sheets.forEach((s,i)=>{
        const on=s.logo&&hasLogo;if(!on)s.logo=null;
        files.push({n:`xl/worksheets/sheet${i+1}.xml`,d:T(s.xml())});
        if(on){
          files.push({n:`xl/worksheets/_rels/sheet${i+1}.xml.rels`,d:T(`${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RNS}/drawing" Target="../drawings/drawing${i+1}.xml"/></Relationships>`)});
          files.push({n:`xl/drawings/drawing${i+1}.xml`,d:T(drawingXml(s.logo))});
          files.push({n:`xl/drawings/_rels/drawing${i+1}.xml.rels`,d:T(`${HEAD}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RNS}/image" Target="../media/logo.png"/></Relationships>`)});
        }
      });
      if(hasLogo)files.push({n:"xl/media/logo.png",d:logoBytes});
      return zip(files);
    }};
  return bk;
}
function download(blob,name){
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);
}
return {book,download,ref,colL};
})();
