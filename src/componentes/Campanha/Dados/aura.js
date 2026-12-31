const W = 176,
    H = 176,
    X = 88,
    Y = 88,
    tau = Math.PI * 2,
    { sin, cos, abs, exp, min, max, floor, hypot } = Math;
let canvas, c;
let seed = 71;
const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const grid = Float32Array.from({ length: 65536 }, rand);
const ease = (x) => x * x * (3 - 2 * x);
function noise(x, y) {
    const a = floor(x),
        b = floor(y),
        u = ease(x - a),
        v = ease(y - b),
        i = (a + b * 256) & 65535;
    return (
        ((1 - u) * grid[i] + u * grid[(i + 1) & 65535]) * (1 - v) +
        v * ((1 - u) * grid[(i + 256) & 65535] + u * grid[(i + 257) & 65535])
    );
}
function glow(x, y, r, color, k = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, k);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "#00000000");
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
}
function star(x, y, r, col) {
    c.fillStyle = col;
    c.beginPath();
    c.moveTo(x, y - r);
    for (let i = 0; i < 4; i++) {
        const a = (i * tau) / 4;
        c.quadraticCurveTo(
            x + r * 0.13 * (sin(a) + cos(a)),
            y + r * 0.13 * (sin(a) - cos(a)),
            x + r * cos(a),
            y + r * sin(a),
        );
    }
    c.fill();
}
const particles = Array.from({ length: 135 }, () => [rand(), rand(), rand(), rand()]);
export const ouro = (ctx, main, l, t, n) => {
    const s = 0.75 * sin(t) + n[0] * 0.25;
    const g = ctx.createLinearGradient(-1, -0.2, 1, 0.45);
    const v = main ? 0 : l * 14;
    g.addColorStop(0, "hsl(276 47% " + (22 + v) + "%)");
    g.addColorStop(0.5 + s * 0.38, "hsl(" + (main ? 278 : 281) + " 51% " + (main ? 34 : 33 + v) + "%)");
    g.addColorStop(0.81 + s * 0.15, "hsl(315 44% " + (28 + v) + "%)");
    g.addColorStop(1, "hsl(33 92% " + (47 + v) + "%)");
    return g;
};
let img;
function pintar(i) {
    const t = (i * tau) / 80,
        ct = cos(t),
        st = sin(t),
        pulse = 0.5 + 0.5 * cos(t * 2),
        R = 93;
    c.globalCompositeOperation = "source-over";
    for (let j = 0; j < H; j++)
        for (let k = 0; k < W; k++) {
            const x = (k - X) * 2,
                y = (j - Y) * 2,
                r = hypot(x, y),
                offset = (j * W + k) * 4;
            const halo = exp(-((r - 92) ** 2) / 2600);
            let red = 70 * halo,
                green = 28 * halo,
                blue = 9 * halo;
            if (r > 72 && r < 210) {
                const u = x / 40,
                    v = y / 46,
                    up = max(0, -y / r);
                const m = noise(u * 1.3 + ct, v + st),
                    a = u + 1.6 * m + 0.3 * sin(3 * v + 2 * t);
                const h = noise(2 * a + ct, (v + st) * 2),
                    q = noise(a * 4 + st, v * 4 + 2 * ct);
                const flicker = 0.53 * h + 0.29 * q + 0.18 * noise(a * 8 + ct, v * 8 + st);
                const plume = (25 + 100 * up) * (flicker - 0.25) * 1.55;
                const edge = R + plume + 5 * pulse + 5 * sin(Math.atan2(y, x) * 7 + t * 3) - r;
                const heat = max(0, min(1, (edge + 8) / 30)),
                    line = exp(-abs(edge) / 3.5) * max(0, h - 0.23);
                const fall = max(0, min(1, (210 - r) / 40));
                red += fall * (170 * heat + 225 * line + 48 * exp(-abs(edge) / 20));
                green += fall * (147 * heat ** 1.4 + 190 * line + 34 * exp(-abs(edge) / 15));
                blue += fall * (39 * heat ** 3 + 85 * line);
            }
            const alpha = min(255, red) * max(0, min(1, (176 - r) / 32));
            img.data[offset] = 255;
            img.data[offset + 1] = (255 * green) / max(red, 1);
            img.data[offset + 2] = (255 * blue) / max(red, 1);
            img.data[offset + 3] = alpha;
        }
    c.putImageData(img, 0, 0);
    c.save();
    c.translate(X, Y);
    c.scale(0.5, 0.5);
    c.globalCompositeOperation = "lighter";
    for (let n = 0; n < 96; n++) {
        const angle = n * 2.4 + 0.05 * sin(t + n),
            len = 130 + 70 * (0.5 + 0.5 * sin(n * 35 + t * 2)),
            w = 0.008 + 0.04 * (1 + sin(n * 5));
        c.save();
        c.rotate(angle);
        const g = c.createLinearGradient(84, 0, len, 0);
        g.addColorStop(0, "rgba(255,193,58," + (0.08 + 0.07 * cos(n * 3 + t * 3)) + ")");
        g.addColorStop(1, "#af530000");
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(79, -1);
        c.lineTo(len, 0);
        c.lineTo(79, 79 * w);
        c.fill();
        c.restore();
    }
    for (let [a, b, k, s] of particles) {
        const life = (b + (t / tau) * (1 + floor(k * 3))) % 1,
            angle = a * tau,
            dist = 88 + life * (45 + 80 * s);
        const x = cos(angle) * dist + 10 * sin(t * 2 + 12 * s),
            y = sin(angle) * dist - 65 * life;
        c.globalAlpha = sin(life * Math.PI) * (0.62 + 0.38 * cos(t * 4 + 22 * a));
        glow(x, y, 5 + k * 5, "#ff9d28a8");
        if (s > 0.77) star(x, y, 2 + 6 * k, "#ffed9b");
        else {
            c.fillStyle = "#ffdd7e";
            c.beginPath();
            c.ellipse(x, y, 0.6 + k, 1 + k * 2, cos(angle) * 0.55, 0, tau);
            c.fill();
        }
    }
    c.globalAlpha = 1;
    glow(0, 126, 113, "#f093415a", 0.085);
    glow(0, 126, 66, "#ffce6790", 0.027);
    c.globalCompositeOperation = "source-over";
    for (let n = 0; n < 6; n++) {
        const a = ((n + 0.5) * tau) / 6,
            x = cos(a) * 96,
            y = sin(a) * 96 + 3 * sin(t),
            l = (0.5 + 0.5 * cos(t * 2 + n * 2.1)) ** 4;
        c.globalAlpha = 0.25 + 0.75 * l;
        glow(x, y, 29, "#ffac37");
        star(x, y, 5 + 14 * l, "#fff8bb");
    }
    c.restore();
}
let quadro = -1;
export function aura(ctx, tempo) {
    if (!canvas) {
        canvas = document.createElement("canvas");
        canvas.width = W;
        canvas.height = H;
        c = canvas.getContext("2d", { willReadFrequently: true });
        img = c.createImageData(W, H);
    }
    const i = Math.floor(tempo * 23) % 80;
    if (i !== quadro) {
        pintar(i);
        quadro = i;
    }
    ctx.drawImage(canvas, -52, -54, 104, 104);
}
