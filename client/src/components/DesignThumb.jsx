import { useEffect, useState } from "react";
import api from "../lib/api";

export default function DesignThumb({ id, alt = "Design preview" }) {
  const [src, setSrc] = useState(null);

  useEffect(() => {
    let url;
    let alive = true;
    api
      .get(`/designs/${id}/thumbnail`, { responseType: "blob" })
      .then((r) => {
        if (!alive) return;
        url = URL.createObjectURL(r.data);
        setSrc(url);
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);

  return src ? (
    <img
      src={src}
      alt={alt}
      className="w-full aspect-square object-contain rounded-lg border border-line bg-white"
    />
  ) : (
    <div className="w-full aspect-square rounded-lg bg-line animate-pulse" />
  );
}
