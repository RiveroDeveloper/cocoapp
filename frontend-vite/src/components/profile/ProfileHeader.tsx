import { useRef } from "react";
import { Camera, User } from "lucide-react";

interface ProfileHeaderProps {
  name: string;
  detail: string;
  avatar?: string;
  uploading: boolean;
  /** Sin esta función la foto no se puede cambiar (demo sin cuenta). */
  onAvatarChange?: (file: File) => void;
}

const ProfileHeader = ({ name, detail, avatar, uploading, onAvatarChange }: ProfileHeaderProps) => {
  const archivo = useRef<HTMLInputElement>(null);
  return (
    <div className="persona">
      <span className="persona__foto">{avatar ? <img src={avatar} alt="" /> : <User size={20} aria-hidden="true" />}</span>
      <div>
        <h2>{name}</h2>
        <p className="suave">{detail}</p>
      </div>
      {onAvatarChange && (
        <>
          <input
            ref={archivo}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) onAvatarChange(file);
            }}
          />
          <button
            type="button"
            className="icono"
            aria-label={uploading ? "Subiendo foto" : "Cambiar foto de perfil"}
            title="Cambiar foto de perfil"
            disabled={uploading}
            onClick={() => archivo.current?.click()}
          >
            <Camera size={17} />
          </button>
        </>
      )}
    </div>
  );
};

export default ProfileHeader;
