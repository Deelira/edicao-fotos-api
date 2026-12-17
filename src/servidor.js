import http from 'node:http';
import sharp from 'sharp';

const PORTA = process.env.PORT || 3000;
const LIMITE = 25 * 1024 * 1024;

export const PRESETS = {
  natural:        { brilho: 1.03, saturacao: 1.08, contraste: 1.04, nitidez: 0.8, normalizar: true },
  vibrante:       { brilho: 1.04, saturacao: 1.35, contraste: 1.10, nitidez: 1.0, normalizar: true },
  quente:         { brilho: 1.05, saturacao: 1.15, contraste: 1.05, nitidez: 0.8, matiz: 8, normalizar: true },
  frio:           { brilho: 1.02, saturacao: 1.05, contraste: 1.06, nitidez: 0.8, matiz: -8, normalizar: true },
  casamento:      { brilho: 1.08, saturacao: 0.92, contraste: 0.96, nitidez: 0.5, gama: 1.05, normalizar: true },
  festa:          { brilho: 1.06, saturacao: 1.28, contraste: 1.14, nitidez: 1.1, normalizar: true },
  'preto-e-branco': { brilho: 1.03, saturacao: 0, contraste: 1.12, nitidez: 1.0, cinza: true, normalizar: true },
};

function svgMarca(texto, largura, altura) {
  const menor = Math.min(largura, altura);
  const fonte = Math.max(14, Math.round(menor * 0.033));
  const margem = Math.round(menor * 0.028);
  const esc = texto.replace(/[<>&"]/g, '');
  return Buffer.from(`<svg width="${largura}" height="${altura}" xmlns="http://www.w3.org/2000/svg">
    <text x="${largura - margem}" y="${altura - margem}" text-anchor="end"
      font-family="DejaVu Sans, Arial, sans-serif" font-size="${fonte}" font-weight="600"
      fill="white" fill-opacity="0.92" stroke="black" stroke-opacity="0.35" stroke-width="${Math.max(1, fonte / 18)}">${esc}</text></svg>`);
}

export async function editar(buffer, { preset = 'natural', marca = null, qualidade = 92, larguraMax = null } = {}) {
  const p = PRESETS[preset] || PRESETS.natural;
  let img = sharp(buffer).rotate();
  const meta = await img.metadata();
  if (larguraMax && meta.width > larguraMax) img = img.resize({ width: larguraMax });
  if (p.normalizar) img = img.normalize();
  if (p.cinza) img = img.grayscale();
  img = img.modulate({ brightness: p.brilho, saturation: p.saturacao, hue: p.matiz || 0 });
  if (p.contraste !== 1) img = img.linear(p.contraste, -(128 * p.contraste) + 128);
  if (p.gama) img = img.gamma(p.gama);
  img = img.sharpen({ sigma: p.nitidez });
  let saida = await img.jpeg({ quality: qualidade, mozjpeg: true }).toBuffer();
  if (marca) {
    const m = await sharp(saida).metadata();
    saida = await sharp(saida).composite([{ input: svgMarca(String(marca), m.width, m.height) }])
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
  const u = new URL(req.url, 'http://localhost');
  const json = (cod, obj) => { res.writeHead(cod, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };
  try {
    if (req.method === 'GET' && u.pathname === '/') return json(200, { servico: 'API de Edição de Fotos — Alisson Lira', presets: Object.keys(PRESETS), uso: 'POST /editar {url, preset, marca} ou envie a imagem crua no corpo com ?preset=vibrante&marca=@fotografo' });
    if (req.method === 'GET' && u.pathname === '/saude') return json(200, { ok: true });
    if (req.method === 'POST' && u.pathname === '/editar') {
      const partes = []; let total = 0;
      for await (const c of req) { total += c.length; if (total > LIMITE) throw new Error('Arquivo maior que 25 MB'); partes.push(c); }
      const corpo = Buffer.concat(partes);
      let buffer, opcoes = { preset: u.searchParams.get('preset') || 'natural', marca: u.searchParams.get('marca') };
      if ((req.headers['content-type'] || '').includes('application/json')) {
        const dados = JSON.parse(corpo.toString());
        if (!dados.url) throw new Error('Informe a url da imagem');
        buffer = await baixar(dados.url);
        opcoes = { preset: dados.preset || 'natural', marca: dados.marca || null, qualidade: dados.qualidade || 92, larguraMax: dados.larguraMax || null };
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
