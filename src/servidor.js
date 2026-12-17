import http from 'node:http';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const PORTA = process.env.PORT || 3000;
const LIMITE = 25 * 1024 * 1024;

/* AL Vision — motor de cor profissional (curva tonal, split tone, HSL
   seletivo, grão e vinheta), inspirado no fluxo de editores profissionais
   como o Lightroom. Mesmo motor no painel, no popup e na API. */
var AL_PRESETS={
"original":{nome:"Original",desc:"Sem edição",css:"none"},
"natural-pro":{nome:"Natural Pro",desc:"Equilíbrio limpo, cor fiel",exp:.05,contraste:12,sombras:18,realces:-15,vibracao:18,saturacao:4,curvaS:12,vinheta:8,nitidez:.7,css:"brightness(1.05) saturate(1.18) contrast(1.08)",hsl:{verde:[0,8,0],azul:[0,10,0]}},
"editorial":{nome:"Editorial",desc:"Contraste seco, cor contida",contraste:22,sombras:10,realces:-25,pretos:-12,temp:-6,vibracao:-8,saturacao:-14,fade:6,curvaS:20,vinheta:18,grao:4,nitidez:.9,css:"brightness(1.02) saturate(.82) contrast(1.18)",splitS:[70,90,110,10],hsl:{verde:[0,-30,-5],laranja:[0,-12,0],azul:[0,-18,0]}},
"retrato-luz":{nome:"Retrato & Luz",desc:"Pele suave, luz macia",exp:.12,contraste:6,sombras:28,realces:-30,brancos:10,temp:10,vibracao:10,saturacao:-4,fade:8,curvaS:8,vinheta:12,nitidez:.5,css:"brightness(1.1) saturate(1.05) contrast(1.04) sepia(.12)",splitH:[255,205,160,14],hsl:{laranja:[0,-14,10],vermelho:[0,-8,6]}},
"casamento-fineart":{nome:"Casamento Fine Art",desc:"Claro, pastel, atemporal",exp:.18,contraste:-8,sombras:35,realces:-35,pretos:15,temp:8,vibracao:-6,saturacao:-18,fade:14,curvaS:-6,vinheta:6,nitidez:.45,css:"brightness(1.16) saturate(.82) contrast(.92) sepia(.1)",splitH:[255,240,215,16],hsl:{verde:[0,-35,12],azul:[0,-25,8],laranja:[0,-10,8]}},
"hora-dourada":{nome:"Hora Dourada",desc:"Sol quente, dourado rico",exp:.08,contraste:14,sombras:20,realces:-20,temp:38,tint:6,vibracao:22,saturacao:8,fade:5,curvaS:14,vinheta:22,grao:5,nitidez:.7,css:"brightness(1.07) saturate(1.3) contrast(1.1) sepia(.35) hue-rotate(-8deg)",splitH:[255,180,90,22],splitS:[60,70,80,8],hsl:{laranja:[0,22,6],amarelo:[0,18,4],verde:[0,-18,-6],azul:[0,-28,0]}},
"cinema":{nome:"Cinema",desc:"Sombras teal, luz quente, grão",exp:-.02,contraste:20,sombras:12,realces:-28,pretos:-8,temp:-4,vibracao:-12,saturacao:-16,fade:12,curvaS:22,vinheta:38,grao:13,nitidez:.6,css:"brightness(1.02) saturate(.84) contrast(1.16)",splitS:[0,95,105,26],splitH:[255,185,110,18],hsl:{verde:[0,-28,-4],azul:[0,-10,-8],laranja:[0,8,2]}},
"festa-flash":{nome:"Festa & Flash",desc:"Impacto, cor viva, preto firme",exp:.06,contraste:26,sombras:22,realces:-18,pretos:-14,temp:-8,vibracao:30,saturacao:12,curvaS:24,vinheta:26,grao:6,nitidez:1,css:"brightness(1.06) saturate(1.45) contrast(1.2)",splitS:[50,70,130,10],hsl:{azul:[0,20,0],roxo:[0,18,0],laranja:[0,10,0]}},
"pb-classico":{nome:"P&B Clássico",desc:"Preto e branco de filme",contraste:30,sombras:15,realces:-20,pretos:-18,saturacao:-100,fade:8,curvaS:28,vinheta:42,grao:17,nitidez:.9,css:"grayscale(1) brightness(1.05) contrast(1.28)",splitS:[70,85,110,10],splitH:[255,225,190,10],hsl:{vermelho:[0,0,10],laranja:[0,0,14],amarelo:[0,0,8],verde:[0,0,-6],azul:[0,0,-16]}}
};
var AL_ALIAS={natural:"natural-pro",vibrante:"festa-flash",quente:"hora-dourada",frio:"editorial",casamento:"casamento-fineart",festa:"festa-flash","preto-e-branco":"pb-classico"};
function alPreset(chave){return AL_PRESETS[AL_ALIAS[chave]||chave]||AL_PRESETS["natural-pro"]}
function alChave(chave){return AL_PRESETS[AL_ALIAS[chave]||chave]?(AL_ALIAS[chave]||chave):"natural-pro"}
var AL_FAIXAS={vermelho:0,laranja:30,amarelo:60,verde:120,aqua:180,azul:240,roxo:280,magenta:320};
function alPesoFaixa(h,centro){var d=Math.abs(h-centro);if(d>180)d=360-d;return Math.max(0,1-d/55)}
/* Processa ImageData (ou {data,width,height}) no lugar. intensidade 0-100.
   ajustes: {brilho,contraste,saturacao} extras dos sliders (-100..100). */
function alProcessar(img,chave,intensidade,ajustes){
 var p=alPreset(chave),d=img.data,w=img.width,h=img.height;
 var k=(intensidade==null?100:intensidade)/100;
 ajustes=ajustes||{};
 var expMul=Math.pow(2,(p.exp||0)+ (ajustes.brilho||0)/220);
 var temp=(p.temp||0)/100,tint=(p.tint||0)/100;
 var rMul=expMul*(1+temp*.16),gMul=expMul*(1+tint*.05),bMul=expMul*(1-temp*.16);
 var cont=((p.contraste||0)+(ajustes.contraste||0))/100;
 var som=(p.sombras||0)/100,rea=(p.realces||0)/100,bra=(p.brancos||0)/100,pre=(p.pretos||0)/100;
 var fade=(p.fade||0)/255,curva=(p.curvaS||0)/100;
 var satExtra=(ajustes.saturacao||0)/100;
 var vin=(p.vinheta||0)/100,grao=(p.grao||0)/100;
 var cx=w/2,cy=h/2,maxDist=Math.sqrt(cx*cx+cy*cy);
 for(var i=0;i<d.length;i+=4){
  var px=(i/4)%w,py=((i/4)/w)|0;
  var or=d[i]/255,og=d[i+1]/255,ob=d[i+2]/255;
  var r=or*rMul,g=og*gMul,b=ob*bMul;
  var lum=.2126*r+.7152*g+.0722*b;
  /* regiões tonais (sombras/realces/brancos/pretos) */
  var ajuste=som*.34*Math.pow(1-lum,2)+rea*.34*lum*lum+bra*.2*Math.pow(lum,4)+pre*.22*Math.pow(1-lum,4);
  r+=ajuste;g+=ajuste;b+=ajuste;
  /* contraste + curva tonal (fade nos pretos + S) */
  r=(r-.5)*(1+cont*.55)+.5;g=(g-.5)*(1+cont*.55)+.5;b=(b-.5)*(1+cont*.55)+.5;
  r=fade+r*(1-fade)+curva*.16*Math.sin((Math.min(1,Math.max(0,r))-.5)*Math.PI);
  g=fade+g*(1-fade)+curva*.16*Math.sin((Math.min(1,Math.max(0,g))-.5)*Math.PI);
  b=fade+b*(1-fade)+curva*.16*Math.sin((Math.min(1,Math.max(0,b))-.5)*Math.PI);
  r=Math.min(1,Math.max(0,r));g=Math.min(1,Math.max(0,g));b=Math.min(1,Math.max(0,b));
  /* HSL seletivo + vibração/saturação */
  var mx=Math.max(r,g,b),mn=Math.min(r,g,b),l=(mx+mn)/2,delta=mx-mn;
  if(delta>0.0001||p.saturacao===-100){
   var hue;
   if(delta<0.0001)hue=0;
   else if(mx===r)hue=60*(((g-b)/delta)%6);
   else if(mx===g)hue=60*((b-r)/delta+2);
   else hue=60*((r-g)/delta+4);
   if(hue<0)hue+=360;
   var s=delta<0.0001?0:delta/(1-Math.abs(2*l-1)||1);
   if(p.hsl){for(var faixa in p.hsl){var peso=alPesoFaixa(hue,AL_FAIXAS[faixa]);if(peso>0){var aj=p.hsl[faixa];hue+=aj[0]*peso;s*=1+(aj[1]/100)*peso;l+=aj[2]/100*peso*.5}}}
   var vib=(p.vibracao||0)/100;
   s*=1+vib*(1-s)+((p.saturacao||0)/100)+satExtra;
   s=Math.min(1,Math.max(0,s));l=Math.min(1,Math.max(0,l));
   if(hue<0)hue+=360;if(hue>=360)hue-=360;
   var c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((hue/60)%2-1)),m=l-c/2;
   if(hue<60){r=c;g=x;b=0}else if(hue<120){r=x;g=c;b=0}else if(hue<180){r=0;g=c;b=x}
   else if(hue<240){r=0;g=x;b=c}else if(hue<300){r=x;g=0;b=c}else{r=c;g=0;b=x}
   r+=m;g+=m;b+=m;
  }else if(satExtra||p.vibracao){
   var media=(r+g+b)/3,f=1+satExtra+((p.vibracao||0)/100)*.5;
   r=media+(r-media)*f;g=media+(g-media)*f;b=media+(b-media)*f;
  }
  /* split tone: cor nas sombras e nas luzes */
  lum=.2126*r+.7152*g+.0722*b;
  if(p.splitS){var ws=Math.pow(1-lum,2)*(p.splitS[3]/100)*.55;r+=(p.splitS[0]/255-lum)*ws;g+=(p.splitS[1]/255-lum)*ws;b+=(p.splitS[2]/255-lum)*ws}
  if(p.splitH){var wh=lum*lum*(p.splitH[3]/100)*.55;r+=(p.splitH[0]/255-lum)*wh;g+=(p.splitH[1]/255-lum)*wh;b+=(p.splitH[2]/255-lum)*wh}
  /* mistura pela intensidade */
  r=or+(r-or)*k;g=og+(g-og)*k;b=ob+(b-ob)*k;
  /* vinheta */
  if(vin>0){var dx=px-cx,dy=py-cy,dist=Math.sqrt(dx*dx+dy*dy)/maxDist;var vf=1-vin*k*Math.pow(Math.max(0,dist-.45)/.55,2)*.85;r*=vf;g*=vf;b*=vf}
  /* grão de filme (determinístico, mais forte nos meios-tons/sombras) */
  if(grao>0){var hash=Math.sin(px*127.1+py*311.7)*43758.5453;var ruido=(hash-Math.floor(hash)-.5)*grao*k*.3*(1-Math.abs(lum-.35));r+=ruido;g+=ruido;b+=ruido}
  d[i]=Math.min(255,Math.max(0,r*255));
  d[i+1]=Math.min(255,Math.max(0,g*255));
  d[i+2]=Math.min(255,Math.max(0,b*255));
 }
 return img;
}

export const PRESETS = AL_PRESETS;

export const POSICOES_MARCA = ['centro','inferior-esquerdo','inferior-direito','superior-esquerdo','superior-direito'];
function svgMarca(texto, largura, altura, posicao = 'inferior-esquerdo') {
  const menor = Math.min(largura, altura);
  const fonte = Math.max(14, Math.round(menor * 0.033));
  const margem = Math.round(menor * 0.028);
  const esc = texto.replace(/[<>&"]/g, '');
  const pos = POSICOES_MARCA.includes(posicao) ? posicao : 'inferior-esquerdo';
  const x = pos === 'centro' ? largura / 2 : pos.endsWith('esquerdo') ? margem : largura - margem;
  const y = pos === 'centro' ? altura / 2 : pos.startsWith('superior') ? margem + fonte * 0.8 : altura - margem;
  const anchor = pos === 'centro' ? 'middle' : pos.endsWith('esquerdo') ? 'start' : 'end';
  const baseline = pos === 'centro' ? ' dominant-baseline="middle"' : '';
  return Buffer.from(`<svg width="${largura}" height="${altura}" xmlns="http://www.w3.org/2000/svg">
    <text x="${x}" y="${y}" text-anchor="${anchor}"${baseline}
      font-family="DejaVu Sans, Arial, sans-serif" font-size="${fonte}" font-weight="600"
      fill="white" fill-opacity="0.92" stroke="black" stroke-opacity="0.35" stroke-width="${Math.max(1, fonte / 18)}">${esc}</text></svg>`);
}

export async function editar(buffer, { preset = 'natural-pro', marca = null, posicao = 'inferior-esquerdo', qualidade = 92, larguraMax = null, intensidade = 100 } = {}) {
  const chave = alChave(preset);
  const p = alPreset(chave);
  let img = sharp(buffer).rotate();
  const meta = await img.metadata();
  if (larguraMax && meta.width > larguraMax) img = img.resize({ width: larguraMax });
  // Motor de cor profissional AL Vision (curva, split tone, HSL, grão, vinheta)
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const rgba = new Uint8ClampedArray(info.width * info.height * 4);
  for (let i = 0, j = 0; i < data.length; i += 3, j += 4) {
    rgba[j] = data[i]; rgba[j + 1] = data[i + 1]; rgba[j + 2] = data[i + 2]; rgba[j + 3] = 255;
  }
  alProcessar({ data: rgba, width: info.width, height: info.height }, chave, intensidade, {});
  const rgb = Buffer.alloc(info.width * info.height * 3);
  for (let i = 0, j = 0; j < rgba.length; i += 3, j += 4) {
    rgb[i] = rgba[j]; rgb[i + 1] = rgba[j + 1]; rgb[i + 2] = rgba[j + 2];
  }
  let saidaImg = sharp(rgb, { raw: { width: info.width, height: info.height, channels: 3 } });
  if (p.nitidez) saidaImg = saidaImg.sharpen({ sigma: p.nitidez });
  let saida = await saidaImg.jpeg({ quality: qualidade, mozjpeg: true }).toBuffer();
  if (marca) {
    const m = await sharp(saida).metadata();
    saida = await sharp(saida).composite([{ input: svgMarca(String(marca), m.width, m.height, posicao) }])
      .jpeg({ quality: qualidade, mozjpeg: true }).toBuffer();
  }
  return saida;
}

async function baixar(url) {
  const u = new URL(url);
  if (!['http:', 'https:'].includes(u.protocol)) throw new Error('URL inválida');
  if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(u.hostname)) throw new Error('URL não permitida');
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error('Não consegui baixar a imagem: ' + r.status);
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > LIMITE) throw new Error('Imagem maior que 25 MB');
  return buf;
}

const servidor = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end();}
  const u = new URL(req.url, 'http://localhost');
  const json = (cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  try {
    if (req.method === 'GET' && (u.pathname === '/' || u.pathname === '/painel')) { try { const html = await readFile(new URL('../public/index.html', import.meta.url)); res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'}); return res.end(html); } catch { return json(500,{erro:'Painel não encontrado'}); } }
    if (req.method === 'GET' && u.pathname === '/api') return json(200, { servico: 'AL Vision — edição de fotos por Alisson Lira', presets: Object.fromEntries(Object.entries(PRESETS).map(([k,v])=>[k,{nome:v.nome,descricao:v.desc}])), posicoesMarca: POSICOES_MARCA, uso: 'POST /editar {url, preset, marca, posicao} ou envie a imagem crua no corpo com ?preset=vibrante&marca=@fotografo&posicao=centro' });
    if (req.method === 'GET' && u.pathname === '/saude') return json(200, { ok: true });
    if (req.method === 'GET' && u.pathname === '/editar') {
      const url = u.searchParams.get('url');
      if (!url) throw new Error('Informe a url da imagem');
      const editada = await editar(await baixar(url), { preset: u.searchParams.get('preset') || 'natural-pro', intensidade: Math.min(100,Math.max(0,parseInt(u.searchParams.get('intensidade'))||100)), marca: u.searchParams.get('marca'), posicao: u.searchParams.get('posicao') || u.searchParams.get('posicaoMarca') || 'inferior-esquerdo', qualidade: Math.min(100,Math.max(50,parseInt(u.searchParams.get('qualidade'))||92)) });
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': editada.length, 'Cache-Control': 'public, max-age=86400' });
      return res.end(editada);
    }
    if (req.method === 'POST' && u.pathname === '/editar') {
      const partes = []; let total = 0;
      for await (const c of req) { total += c.length; if (total > LIMITE) throw new Error('Arquivo maior que 25 MB'); partes.push(c); }
      const corpo = Buffer.concat(partes);
      let buffer, opcoes = { preset: u.searchParams.get('preset') || 'natural-pro', intensidade: Math.min(100,Math.max(0,parseInt(u.searchParams.get('intensidade'))||100)), marca: u.searchParams.get('marca'), posicao: u.searchParams.get('posicao') || u.searchParams.get('posicaoMarca') || 'inferior-esquerdo', qualidade: Math.min(100,Math.max(50,parseInt(u.searchParams.get('qualidade'))||92)) };
      if ((req.headers['content-type'] || '').includes('application/json')) {
        const dados = JSON.parse(corpo.toString());
        if (!dados.url) throw new Error('Informe a url da imagem');
        buffer = await baixar(dados.url);
        opcoes = { preset: dados.preset || 'natural-pro', intensidade: dados.intensidade ?? 100, marca: dados.marca || null, posicao: dados.posicao || dados.posicaoMarca || 'inferior-esquerdo', qualidade: dados.qualidade || 92, larguraMax: dados.larguraMax || null };
      } else buffer = corpo;
      const editada = await editar(buffer, opcoes);
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': editada.length });
      return res.end(editada);
    }
    json(404, { erro: 'Rota não encontrada' });
  } catch (e) { json(400, { erro: e.message }); }
});

if (import.meta.url === `file://${process.argv[1]}`) servidor.listen(PORTA, () => console.log('API de edição ouvindo na porta ' + PORTA));
export default servidor;
