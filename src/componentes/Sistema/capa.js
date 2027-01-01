const formatos = ["image/jpeg", "image/png", "image/webp"];
const limite = 160 * 1024;

export function capaValida(capa) {
    return typeof capa === "string" && (/^https:\/\//i.test(capa) ||
        (capa.length <= 4 * Math.ceil(limite / 3) + 32 && /^data:image\/(webp|jpeg);base64,[A-Za-z0-9+/]+=*$/.test(capa)));
}

export async function prepararCapa(arquivo, prova = false) {
    if (!formatos.includes(arquivo.type)) throw Error("Escolha uma imagem JPG, PNG ou WebP.");
    if (arquivo.size > 10 * 1024 * 1024) throw Error("Escolha uma imagem de até 10 MB.");

    const imagem = new Image();
    imagem.src = URL.createObjectURL(arquivo);
    try {
        await imagem.decode();
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const tipo = canvas.toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
        // Limita o tamanho inclusive em fotos com muitos detalhes.
        for (const largura of [1440, 1080, 810, 600, 420]) {
            const escala = Math.min(1, largura / imagem.naturalWidth, largura / (prova ? 1 : 2) / imagem.naturalHeight);
            canvas.width = Math.max(1, Math.round(imagem.naturalWidth * escala));
            canvas.height = Math.max(1, Math.round(imagem.naturalHeight * escala));
            if (tipo === "image/jpeg") {
                ctx.fillStyle = "#fff";
                ctx.fillRect(0, 0, canvas.width, canvas.height);
            }
            ctx.drawImage(imagem, 0, 0, canvas.width, canvas.height);
            const capa = canvas.toDataURL(tipo, 0.84);
            if (prova ? capa.length <= 350000 : capaValida(capa)) return capa;
        }
    } catch {
        throw Error("Não foi possível abrir a imagem. Tente outro arquivo.");
    } finally {
        URL.revokeObjectURL(imagem.src);
    }
    throw Error("Não foi possível reduzir a imagem. Escolha uma imagem menor.");
}
