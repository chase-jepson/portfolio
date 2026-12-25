import type { Dispatch } from 'preact/hooks';
import { isComplete, ProductDrawer } from '../product-catalog/ProductDrawer';
import { SaveQuestion } from '../product-catalog/SaveQuestion';
import type { Product, Sku } from '../product-catalog/types';
import { Badge } from './Badge';
import { choicesFor } from './choices';
import { Images } from './Images';
import { newPhoto, toScoreInput, type Photos } from './listings';
import { Ring, ringOf } from './Ring';
import { scoreOfSize, whySizeIsOut } from './score';
import { hasChanges, resultOf, type Action, type State } from './store';

function SizeRing({ product, photos, sku }: { product: Product; photos: Photos; sku: Sku }) {
  const input = toScoreInput(product, photos);
  const index = product.skus.findIndex(({ id }) => id === sku.id);
  const score = input.status === 'active' ? scoreOfSize(input, index) : undefined;
  const why = whySizeIsOut(input.sizes[index]!) ?? (score === undefined ? 'No score' : undefined);
  const label = score === undefined ? `This size doesn’t count toward the score: ${why!.toLowerCase()}` : `This size on its own: ${score} of 100`;
  return (
    <span class="chs-size" role="img" aria-label={label}>
      <Ring state={score === undefined ? { kind: 'none', reason: why! } : { kind: 'score', score }} size="size" isLabelled={false} />
      {score === undefined && <span aria-hidden="true">Not counted: {why}</span>}
    </span>
  );
}

export interface DrawerLayerProps {
  state: State;
  send: Dispatch<Action>;
  minutes: () => number;
}

export function DrawerLayer({ state, send, minutes }: DrawerLayerProps) {
  const { drawer } = state;
  if (!drawer) return null;
  const { draft, photos } = drawer;
  const result = resultOf(draft, photos);
  const sizesCounted = toScoreInput(draft, photos).sizes.filter((size) => !whySizeIsOut(size)).length;
  const images = (sku: Sku) => {
    const own = photos[sku.id] ?? [];
    return (
      <Images
        photos={own}
        onAdd={() => send({ type: 'photos', skuId: sku.id, photos: [...own, newPhoto(draft, own)] })}
        onRemove={(photo) => send({ type: 'photos', skuId: sku.id, photos: own.filter((each) => each !== photo) })}
      />
    );
  };

  return (
    <>
      <ProductDrawer
        draft={draft}
        hasChanges={hasChanges(state)}
        choices={choicesFor(draft)}
        section={drawer.section}
        onSection={(id) => send({ type: 'section', id })}
        skuId={drawer.skuId}
        onSku={(id) => send({ type: 'sku', id })}
        onChange={(next) => send({ type: 'edit', draft: next })}
        onSave={() => send({ type: 'save', minutes: minutes() })}
        onClose={() => send({ type: 'close' })}
        isBehind={!!drawer.question}
        titleEnd={result.isScored && <Badge result={result} ring={ringOf(result, state.savingId === draft.id)} sizesCounted={sizesCounted} card={state.card} onCard={(card) => send({ type: 'card', card })} />}
        skuAddOns={{ beside: (sku) => <SizeRing product={draft} photos={photos} sku={sku} />, end: images }}
      />
      {drawer.question && (
        <SaveQuestion
          canSave={isComplete(draft)}
          onSave={() => send({ type: 'save', minutes: minutes(), andClose: true })}
          onDiscard={() => send({ type: 'discard' })}
          onStay={() => send({ type: 'stay' })}
        />
      )}
    </>
  );
}
