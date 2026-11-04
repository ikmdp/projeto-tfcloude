// Converte as cores escuras do projeto para o tema claro (paleta em src/styles.css).
// Uso (na pasta "frontend"):
//   node tema-claro.mjs --simular   -> só mostra o que mudaria
//   node tema-claro.mjs             -> aplica a troca
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const RAIZ = join(process.cwd(), 'src');
const simular = process.argv.includes('--simular');
const IGNORAR = new Set(['styles.css']);

// Fundos cheios onde o texto branco continua branco (botões, selos fortes)
const FUNDOS_SOLIDOS = new Set(['#4a69ff', '#5d79ff', '#d94f4f', '#e86060', '#2f8f3f', '#6cbcff', '#8aa0ff']);

const naoMapeadas = new Map();

function expandir(hex) {
  const h = hex.toLowerCase();
  return h.length === 4 ? `#${h[1]}${h[1]}${h[2]}${h[2]}${h[3]}${h[3]}` : h;
}

function mapearHex(cat, hex, ctx) {
  const t = {
    '#ffffff': { texto: ctx.solido ? '--sobre-marinho' : '--texto-forte', fundo: '--campo', borda: '--borda-forte' },
    '#181a22': { fundo: '--fundo' },
    '#15161e': { fundo: ctx.campo ? '--campo' : ctx.lateral ? '--lateral' : '--poco' },
    '#1f212b': { fundo: '--superficie' },
    '#1a1c25': { fundo: ctx.campo ? '--campo' : '--poco' },
    '#22242f': { fundo: '--poco' },
    '#1a1b26': { texto: '--texto-forte', fundo: '--fundo' },
    '#050507': { fundo: '--marinho' },
    '#0b1220': { texto: '--sobre-marinho', fundo: '--sobre-marinho' },
    '#4a69ff': { fundo: '--marinho', texto: '--marinho', borda: '--marinho' },
    '#5d79ff': { fundo: '--marinho-hover', texto: '--marinho', borda: '--marinho' },
    '#6cbcff': { fundo: '--marinho', texto: '--marinho', borda: '--marinho' },
    '#8aa0ff': { fundo: '--marinho', texto: '--marinho', borda: '--marinho' },
    '#7d93ff': { texto: '--marinho-hover' },
    '#4aa8f0': { texto: '--marinho' },
    '#6c85ff': { texto: '--marinho' },
    '#9db0ff': { texto: '--marinho' },
    '#a9b8ff': { texto: '--marinho' },
    '#c9d3ff': { texto: '--marinho' },
    '#c4c6d4': { texto: '--texto' },
    '#e4e5ee': { texto: '--texto' },
    '#a3a5b8': { texto: '--texto-suave' },
    '#8e90a3': { texto: '--texto-suave' },
    '#6f7183': { texto: '--placeholder' },
    '#e0b84a': { fundo: '--ambar', texto: '--ambar-texto', borda: '--ambar-borda' },
    '#8fd88f': { texto: '--verde-texto', fundo: '--verde' },
    '#5cc45c': { texto: '--verde-texto', fundo: '--verde', borda: '--verde' },
    '#2f8f3f': { fundo: '--verde', texto: '--verde-texto', borda: '--verde' },
    '#ff6b6b': { texto: '--vermelho-texto', fundo: '--vermelho', borda: '--vermelho' },
    '#ff8a8a': { texto: '--vermelho-texto', fundo: '--vermelho', borda: '--vermelho' },
    '#ffb0b0': { texto: '--vermelho', fundo: '--vermelho', borda: '--vermelho' },
    '#d94f4f': { fundo: '--vermelho', borda: '--vermelho' },
    '#e86060': { fundo: '--vermelho-hover', borda: '--vermelho' },
  }[hex];
  return t ? t[cat] : undefined;
}

function mapearRgba(cat, r, g, b, a) {
  const branco = r >= 250 && g >= 250 && b >= 250;
  if (branco) {
    if (cat === 'borda') return a <= 0.09 ? '--borda-suave' : a <= 0.22 ? '--borda' : '--borda-forte';
    if (cat === 'fundo') return '--hover';
    return '--texto';
  }
  const azul = b >= 200 && r < 200;
  if (azul) return { fundo: '--marinho-fundo', borda: '--marinho-borda', texto: '--marinho' }[cat];
  const ambar = r > 200 && g > 150 && b < 120;
  if (ambar) return { fundo: '--ambar-fundo', borda: '--ambar-borda', texto: '--ambar-texto' }[cat];
  const verde = g > r + 60 && g > b + 60;
  if (verde) return { fundo: '--verde-fundo', borda: '--verde', texto: '--verde-texto' }[cat];
  const vermelho = r > 240 && g < 140 && b < 140;
  if (vermelho) return { fundo: '--vermelho-fundo', borda: '--vermelho-borda', texto: '--vermelho-texto' }[cat];
  const cinza = Math.abs(r - 142) < 12 && Math.abs(g - 144) < 12 && Math.abs(b - 163) < 12;
  if (cinza) return { fundo: '--poco', borda: '--borda', texto: '--texto-suave' }[cat];
  return undefined;
}

function categoria(prop) {
  if (prop === 'color' || prop === 'fill' || prop === 'stroke' || prop === 'caret-color') return 'texto';
  if (prop.startsWith('background')) return 'fundo';
  if (prop.startsWith('border') || prop.startsWith('outline')) return 'borda';
  return null;
}

function converterValor(prop, valor, ctx, arquivo) {
  const cat = categoria(prop);
  if (!cat) return valor;

  if (cat === 'fundo' && /gradient/i.test(valor)) return 'var(--fundo)';

  return valor.replace(/#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)/g, (cor) => {
    // Anel de foco: sempre na cor principal, para aparecer no fundo claro
    if (prop.startsWith('outline')) return 'var(--marinho)';

    const limpo = cor.toLowerCase().replace(/\s+/g, '');
    let token;
    const rgba = /^rgba?\((\d+),(\d+),(\d+)(?:,([\d.]+))?\)$/.exec(limpo);
    if (rgba) {
      token = mapearRgba(cat, +rgba[1], +rgba[2], +rgba[3], rgba[4] === undefined ? 1 : +rgba[4]);
    } else {
      token = mapearHex(cat, expandir(limpo), ctx);
    }

    if (!token) {
      naoMapeadas.set(`${arquivo}  ${prop}: ${cor}`, true);
      return cor;
    }
    return `var(${token})`;
  });
}

function converterBloco(seletor, corpo, arquivo) {
  const sel = seletor.toLowerCase();
  const partes = corpo.split(';');

  const solido = partes.some((p) => {
    const m = /^\s*background(?:-color)?\s*:\s*([\s\S]+)$/i.exec(p);
    return !!m && [...m[1].matchAll(/#[0-9a-f]{3,8}\b/gi)].some((x) => FUNDOS_SOLIDOS.has(expandir(x[0])));
  });

  const ctx = {
    solido,
    campo: /input|select|textarea|option|campo-tags/.test(sel),
    lateral: /\.lateral(?![\w-])/.test(sel),
  };

  return partes
    .map((p) => {
      const m = /^(\s*)([\w-]+)(\s*:\s*)([\s\S]*?)(\s*)$/.exec(p);
      if (!m) return p;
      return `${m[1]}${m[2]}${m[3]}${converterValor(m[2].toLowerCase(), m[4], ctx, arquivo)}${m[5]}`;
    })
    .join(';');
}

function converterCss(texto, arquivo) {
  return texto.replace(/([^{}]+)\{([^{}]*)\}/g, (_todo, seletor, corpo) => {
    return `${seletor}{${converterBloco(seletor, corpo, arquivo)}}`;
  });
}

function listar(pasta) {
  const achados = [];
  for (const nome of readdirSync(pasta)) {
    const caminho = join(pasta, nome);
    if (statSync(caminho).isDirectory()) achados.push(...listar(caminho));
    else if (nome.endsWith('.css') && !IGNORAR.has(nome)) achados.push(caminho);
  }
  return achados;
}

let alterados = 0;
for (const caminho of listar(RAIZ)) {
  const original = readFileSync(caminho, 'utf8');
  const novo = converterCss(original, relative(RAIZ, caminho));
  if (novo === original) continue;

  alterados += 1;
  console.log(`${simular ? '[simulação] ' : ''}${relative(RAIZ, caminho)}`);
  if (!simular) writeFileSync(caminho, novo, 'utf8');
}

console.log(`\n${alterados} arquivo(s) ${simular ? 'seriam alterados' : 'alterados'}.`);
if (naoMapeadas.size) {
  console.log('\nCores que o script não soube trocar (confira à mão):');
  for (const chave of naoMapeadas.keys()) console.log(`  ${chave}`);
}