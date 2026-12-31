import { lazy, Suspense } from "react";

const Ajuda = lazy(() => import("./Ajuda.jsx"));

export default function Termo({ texto, ...props }) {
    return <Suspense fallback={<strong>{texto}</strong>}>
        <Ajuda {...props} texto={texto} termo/>
    </Suspense>;
}
