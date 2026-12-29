// Poliedros em coordenadas 3D. A câmera olha ao longo do eixo Z.
const phi = (1 + Math.sqrt(5)) / 2;
const sinais = [-1, 1];
const menos = (a, b) => a.map((v, i) => v - b[i]);
const produto = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cruz = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
const unitario = v => v.map(x => x / Math.hypot(...v));
const centro = pontos => [0,1,2].map(i => pontos.reduce((s,p) => s + p[i], 0) / pontos.length);

function vertices(n) {
  if (n === 10) {
    const polo = 1.12;
    const altura = polo * Math.tan(Math.PI / 10) ** 2;
    return [[0,0,polo], [0,0,-polo], ...Array.from({length:10}, (_,i) => {
      const a = i * Math.PI / 5;
      return [Math.cos(a), Math.sin(a), i % 2 ? altura : -altura];
    })];
  }
  const pontos = [];
  for (const a of sinais) {
    if (n === 8) pontos.push([a,0,0], [0,a,0], [0,0,a]);
    for (const b of sinais) {
      if (n === 4) pontos.push([a,b,a*b]);
      if (n === 6 || n === 12) pontos.push([a,b,1], [a,b,-1]);
      if (n === 12 || n === 20) {
        const x = n === 12 ? a / phi : a, y = b * phi;
        pontos.push([0,x,y], [x,y,0], [y,0,x]);
      }
    }
  }
  const raio = Math.hypot(...pontos[0]);
  return pontos.map(p => p.map(x => x / raio));
}

// Agrupa vértices coplanares no contorno convexo e ordena cada face.
function construir(n) {
  const v = vertices(n), faces = [], vistos = new Set();
  for (let i=0; i<v.length; i++) for (let j=i+1; j<v.length; j++) for (let k=j+1; k<v.length; k++) {
    let z = unitario(cruz(menos(v[j],v[i]), menos(v[k],v[i])));
    if (produto(z,v[i]) < 0) z = z.map(x => -x);
    const distancias = v.map(p => produto(z,menos(p,v[i])));
    if (distancias.some(d => d > 1e-6)) continue;
    const pontos = v.filter((_,idx) => Math.abs(distancias[idx]) < 1e-6);
    const chave = pontos.join(";");
    if (vistos.has(chave)) continue;
    vistos.add(chave);
    const c = centro(pontos);
    const y = unitario(menos(pontos[0],c)), x = cruz(y,z);
    const angulo = p => Math.atan2(produto(menos(p,c),y), produto(menos(p,c),x));
    pontos.sort((a,b) => angulo(a) - angulo(b));
    faces.push({ pontos, c, x, y, z });
  }
  return faces;
}

const modelos = new Map();

export function modelo(n) {
  if (!modelos.has(n)) modelos.set(n, construir(n));
  return modelos.get(n);
}

function girar([x,y,z], a,b,c) {
  const u = y*Math.cos(a) - z*Math.sin(a), v = y*Math.sin(a) + z*Math.cos(a);
  const w = x*Math.cos(b) + v*Math.sin(b);
  return [w*Math.cos(c) - u*Math.sin(c), w*Math.sin(c) + u*Math.cos(c), v*Math.cos(b) - x*Math.sin(b)];
}

// As chamas são desenhadas atrás da face, na escala local de cada dado.
function chama(ctx, tempo, indice) {
  const fase = tempo * 12 + indice;
  const pulso = Math.sin(tempo * Math.PI);
  const halo = ctx.createRadialGradient(0,-4,14,0,-4,51);
  halo.addColorStop(0, "#ffbd32");
  halo.addColorStop(.65, "#ff982d99");
  halo.addColorStop(1, "#ffac3100");
  ctx.fillStyle = halo;
  ctx.fillRect(-51,-55,102,102);
  const fogo = ctx.createLinearGradient(0,-52,0,12);
  fogo.addColorStop(0,"#e65a19");
  fogo.addColorStop(.55,"#ffb12e");
  fogo.addColorStop(1,"#fff7af");
  ctx.fillStyle = fogo;
  for (let i=-3; i<=3; i++) {
    const x = i*10;
    const ponta = -46 + Math.abs(i)*4 - 5*Math.sin(fase+i*4);
    const curva = 5*Math.cos(fase+i);
    ctx.beginPath();
    ctx.moveTo(x-10,6);
    ctx.bezierCurveTo(x-20,-14,x+curva,-18,x+curva,ponta);
    ctx.bezierCurveTo(x+5,-27,x+22,-6,x+9,10);
    ctx.fill();
  }
  for (let i=0; i<12; i++) {
    const altura = (tempo*2+i*.37)%1;
    const x = (i%2 ? 1 : -1)*(36+9*Math.sin(i+altura));
    const y = 10-altura*64;
    ctx.fillStyle = i%3 ? "#e8881d" : "#ffcb48";
    ctx.beginPath();
    ctx.arc(x,y,(1+pulso)*(1.6-altura),0,Math.PI*2);
    ctx.fill();
  }
}

export function desenhar(ctx, dado, t, indice, efeito = 1) {
  const { lados, valor, dezenas } = dado;
  const faces = modelo(lados);
  const alvo = faces[(valor + lados - 1) % lados];
  const resto = (1-t) ** 2;
  const angulos = [resto*(8+indice%4) + (lados === 4 ? .49 : lados === 6 ? .32 : .08), resto*(11+indice%3) - (lados === 6 ? .35 : .07), resto*5];
  const rotacao = p => girar([produto(p,alvo.x),produto(p,alvo.y),produto(p,alvo.z)], ...angulos);
  const raio = lados === 10 ? 38 : 42;
  ctx.save();
  ctx.translate(52, 59);
  ctx.fillStyle = "rgba(43,19,64,.18)";
  ctx.beginPath();
  ctx.ellipse(0,35,32-10*Math.sin(t*Math.PI),5,0,0,2*Math.PI);
  ctx.fill();
  ctx.translate(0,-5-10*Math.abs(Math.sin(t*Math.PI*2))*(1-t));
  const maximo = t === 1 && dado.maximo;
  if (maximo) {
    const impacto = Math.max(0, 1 - efeito*4);
    ctx.translate(3 * impacto * Math.sin(efeito*90), -4 * impacto * Math.sin(efeito*38));
    chama(ctx, efeito, indice);
  }
  ctx.scale(raio,-raio);
  for (const face of faces) {
    const normal = rotacao(face.z);
    if (normal[2] <= 0.0001) continue;
    const luz = produto(normal,[-.4,.6,.65]);
    const pontos = face.pontos.map(rotacao);
    ctx.beginPath();
    pontos.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
    ctx.closePath();
    const tinta = ctx.createLinearGradient(-.6,.8,.6,-.8);
    tinta.addColorStop(0, "hsl(265 43% " + (43 + luz*26) + "%)");
    tinta.addColorStop(1, "hsl(277 49% " + (21 + luz*20) + "%)");
    if (maximo) {
      tinta.addColorStop(.02, "hsl(39 95% " + (46 + luz*24) + "%)");
      tinta.addColorStop(.99, "hsl(12 88% " + (23 + luz*19) + "%)");
    }
    ctx.fillStyle = tinta;
    ctx.fill();
    ctx.strokeStyle = maximo ? "#fff3ad" : "#f9dfb5";
    ctx.lineJoin = "round";
    ctx.lineWidth = .026;
    ctx.stroke();
    const [x,y] = rotacao(face.c), u = rotacao(face.x), v = rotacao(face.y);
    const num = faces.indexOf(face)+1;
    const texto = dezenas ? String(num%10*10).padStart(2,"0") :
      String(dado.unidades ? num%10 : num);
    ctx.save();
    ctx.clip();
    ctx.transform(u[0],u[1],-v[0],-v[1],x,y);
    ctx.scale(.01,.01);
    ctx.font = "bold " + ({4:58,6:66,8:52,10:43,12:48,20:36}[lados]) + "px Georgia";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#fff9ec";
    ctx.fillText(texto,0,2, lados === 10 ? 48 : 66);
    ctx.restore();
  }
  ctx.restore();
}

export function separarDados({ dados, valores }) {
  return dados.flatMap((lados,i) => {
    const valor = valores[i];
    const maximo = valor === lados;
    return lados === 100 ? [
      { lados:10, maximo, valor:Math.floor(valor/10)%10, dezenas:true },
      { lados:10, maximo, valor:valor%10, unidades:true },
    ] : [{ lados, valor, maximo }];
  });
}
