import { useEffect, useRef, useState } from "react";

const DELAI_IMAGE_PERDUE = 3000;

export function useImagesRecues(actif, socket) {
    const [image, setImage] = useState(null);
    const [enDirect, setEnDirect] = useState(false);
    const derniereReception = useRef(0);

    useEffect(() => {
        if (!actif || !socket) return undefined;
        let ancienne = null;

        const surFrame = (data) => {
            const url = URL.createObjectURL(new Blob([data], { type: "image/jpeg" }));
            setImage(url);
            if (ancienne) URL.revokeObjectURL(ancienne); // sinon chaque image reste en mémoire
            ancienne = url;
            derniereReception.current = Date.now();
            setEnDirect(true);
        };
        const verification = window.setInterval(() => {
            setEnDirect(Date.now() - derniereReception.current < DELAI_IMAGE_PERDUE);
        }, 1000);

        socket.on("frame", surFrame);
        return () => {
            socket.off("frame", surFrame);
            window.clearInterval(verification);
            if (ancienne) URL.revokeObjectURL(ancienne);
            setImage(null);
            setEnDirect(false);
        };
    }, [actif, socket]);

    return { image, enDirect };
}
