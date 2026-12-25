import { useState } from "react";
import { toast } from "sonner";
import { cargarSupabase } from "./useAuth";

const TIPOS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_BYTES = 5 * 1024 * 1024;

export function useAvatar() {
  const [uploading, setUploading] = useState(false);

  /** Devuelve true si la foto quedó guardada. */
  const uploadAvatar = async (userId: string, file: File): Promise<boolean> => {
    const extension = TIPOS[file.type];
    if (!extension) {
      toast.error("Elige una imagen JPG, PNG o WEBP.");
      return false;
    }
    if (file.size > MAX_BYTES) {
      toast.error("La imagen pesa más de 5 MB.");
      return false;
    }

    setUploading(true);
    try {
      const supabase = await cargarSupabase();
      const bucket = supabase.storage.from("Cocoa-bucket");
      const { data: anteriores } = await bucket.list("avatars", { search: userId });

      const ruta = `avatars/${userId}-${Date.now()}.${extension}`;
      const subida = await bucket.upload(ruta, file, { cacheControl: "3600", upsert: true });
      if (subida.error) throw subida.error;

      const { error } = await supabase.auth.updateUser({
        data: { avatar_url: bucket.getPublicUrl(ruta).data.publicUrl },
      });
      if (error) throw error;

      // La foto anterior se borra al final: si algo falla antes, el usuario no se queda sin foto.
      const viejas = (anteriores ?? []).filter((f) => f.name.startsWith(userId)).map((f) => `avatars/${f.name}`);
      if (viejas.length) await bucket.remove(viejas);

      toast.success("Foto actualizada.");
      return true;
    } catch {
      toast.error("No se pudo guardar la foto. Inténtalo de nuevo.");
      return false;
    } finally {
      setUploading(false);
    }
  };

  return { uploadAvatar, uploading };
}
