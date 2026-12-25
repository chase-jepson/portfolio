import type { ComponentChildren } from 'preact';
import { useRef } from 'preact/hooks';
import './css/base.css';
import './css/upload.css';

interface UploadTileProps {
  icon: ComponentChildren;
  name: string;
  note: string;
  onClick: () => void;
}

export const UploadTile = ({ icon, name, note, onClick }: UploadTileProps) => (
  <button type="button" class="k-upload" onClick={onClick}>
    <span class="k-upload__dot">{icon}</span>
    <span class="k-upload__name">{name}</span>
    <span class="k-upload__note">{note}</span>
  </button>
);

interface FileTileProps extends Omit<UploadTileProps, 'onClick'> {
  accept: string;
  onFile: (file: File) => void;
}

export function FileTile({ accept, onFile, ...tile }: FileTileProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <UploadTile {...tile} onClick={() => input.current!.click()} />
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(event) => {
          const [file] = event.currentTarget.files ?? [];
          if (file) onFile(file);
          event.currentTarget.value = '';
        }}
      />
    </>
  );
}
