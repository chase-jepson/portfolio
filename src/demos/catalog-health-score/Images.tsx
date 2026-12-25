import { Button, IconButton } from '../kit/Button';
import { IconClose, IconUpload } from '../kit/icons';
import { ProductPhoto } from './photos';

interface ImagesProps {
  photos: readonly string[];
  onAdd: () => void;
  onRemove: (photo: string) => void;
}

export function Images({ photos, onAdd, onRemove }: ImagesProps) {
  return (
    <div class="chs-images">
      <h4 class="k-h-caps pc-caps">Images</h4>
      <div class="chs-images__row">
        {photos.map((photo) => (
          <figure key={photo} class="chs-images__photo">
            <ProductPhoto id={photo} />
            <IconButton label={`Remove photo ${photo.split('-')[1]}`} class="chs-images__remove" onClick={() => onRemove(photo)}><IconClose size={16} /></IconButton>
          </figure>
        ))}
        <Button look="outline" size="small" class="chs-images__upload" data-guide="photo" onClick={onAdd}>
          <IconUpload />
          Upload Images
        </Button>
      </div>
    </div>
  );
}
