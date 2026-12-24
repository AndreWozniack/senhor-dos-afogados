// Giro pela proa em quatro rumos. O navio aponta para onde vai e ocupa as casas nesse sentido.
// Rumo em graus, no sentido horário: 0 norte, 90 leste, 180 sul, 270 oeste.
// A arte do navio precisa ter a proa apontada para cima (rumo 0).

export const cardinal = degrees => ((Math.round(degrees / 90) * 90) % 360 + 360) % 360;

/** Rumo de um passo. Na diagonal exata mantém o rumo se ele acompanha o passo; senão, leste ou oeste. */
export function headingFromStep(dx, dy, current) {
  if (!dx && !dy) return null;
  const vertical = dy > 0 ? 180 : 0;
  const horizontal = dx > 0 ? 90 : 270;
  if (Math.abs(dy) > Math.abs(dx)) return vertical;
  if (Math.abs(dx) > Math.abs(dy)) return horizontal;
  return current === vertical ? vertical : horizontal;
}

/** Rumo exato de um passo, para o grid hexagonal, onde quatro rumos não bastam. */
export function freeHeading(dx, dy) {
  if (!dx && !dy) return null;
  return (Math.round(Math.atan2(dy, dx) * 180 / Math.PI) + 450) % 360;
}

/** Rumo pedido por um giro manual: cada toque na roda vira 90 graus para aquele lado. */
export function headingFromTurn(from, to) {
  const delta = ((to - from) % 360 + 540) % 360 - 180;
  if (!delta) return from;
  if (Math.abs(delta) < 90) return cardinal(from + Math.sign(delta) * 90);
  return cardinal(to);
}

/**
 * Casas do navio depois de virar, sem tirar a proa do lugar.
 * O navio é sempre mais comprido que largo, qualquer que seja o rumo guardado.
 * @param {{x:number, y:number, width:number, height:number}} box  Canto em pixels, tamanho em casas.
 * @param {number} from  Rumo atual.
 * @param {number} to    Novo rumo.
 * @param {number} size  Lado da casa em pixels.
 */
export function turnedBox(box, from, to, size) {
  const length = Math.max(box.width, box.height);
  const beam = Math.min(box.width, box.height);
  const w = box.width * size;
  const h = box.height * size;
  const half = size / 2;

  // Meio da fileira de proa.
  const bow = {
    0: {x: box.x + w / 2, y: box.y + half},
    90: {x: box.x + w - half, y: box.y + h / 2},
    180: {x: box.x + w / 2, y: box.y + h - half},
    270: {x: box.x + half, y: box.y + h / 2}
  }[from];

  const across = beam * size / 2;
  const along = length * size - half;
  const corner = {
    0: {x: bow.x - across, y: bow.y - half},
    90: {x: bow.x - along, y: bow.y - across},
    180: {x: bow.x - across, y: bow.y - along},
    270: {x: bow.x - half, y: bow.y - across}
  }[to];
  const sideways = to % 180 !== 0;
  return {...corner, width: sideways ? length : beam, height: sideways ? beam : length};
}

// Casas atravessadas em relação ao rumo (um 1×2 rumo leste, por exemplo).
export const crooked = (width, height, heading) => width !== height && (width > height) !== (heading % 180 !== 0);

// Divide o caminho em trechos de mesmo rumo; os passos são relativos ao começo do trecho.
export function splitByHeading(points, heading, headingOf = headingFromStep) {
  const legs = [];
  let start;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    if (a.x === b.x && a.y === b.y) continue;
    heading = headingOf(b.x - a.x, b.y - a.y, heading);
    if (legs.at(-1)?.heading !== heading) {
      start = a;
      legs.push({heading, steps: []});
    }
    legs.at(-1).steps.push({dx: b.x - start.x, dy: b.y - start.y, action: b.action});
  }
  return legs;
}

// Mapa de navegação: hexágonos, ou escala em quilômetros quando os hexágonos estão só no desenho.
export const isChart = grid => !!grid && (grid.isHexagonal || /^(km|quil[oô]metro)/i.test(grid.units?.trim() ?? ""));
