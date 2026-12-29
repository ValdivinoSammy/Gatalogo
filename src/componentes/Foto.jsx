import { useEffect, useRef } from "react";

export default function Foto({ arquivo, padrao = import.meta.env.BASE_URL + "iconSparxie.jfif", ...props }) {
  const imagem = useRef(null);
  useEffect(() => {
    if (!(arquivo instanceof Blob)) return;
    const url = URL.createObjectURL(arquivo);
    imagem.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [arquivo, padrao]);
  return <img {...props} ref={imagem} src={arquivo instanceof Blob ? undefined : padrao} />;
}
