import { useEffect, useRef } from "react";

import avatar from "../assets/avatar.svg";

export default function Foto({ arquivo, padrao = avatar, ...props }) {
  const imagem = useRef(null);
  useEffect(() => {
    if (!(arquivo instanceof Blob)) return;
    const url = URL.createObjectURL(arquivo);
    imagem.current.classList.remove("foto-revelada");
    imagem.current.classList.add("foto-pendente");
    imagem.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [arquivo, padrao]);
  return <img {...props} ref={imagem} onLoad={e => {
    if (e.currentTarget.classList.contains("foto-pendente")) {
      e.currentTarget.classList.replace("foto-pendente", "foto-revelada");
    }
    props.onLoad?.(e);
  }} src={arquivo instanceof Blob ? undefined : padrao} />;
}
