import { HistoryPanel } from '../product-catalog/HistoryPanel';
import { choicesFrom, isComplete, ProductDrawer } from '../product-catalog/ProductDrawer';
import { SaveQuestion } from '../product-catalog/SaveQuestion';
import { DrawerPage } from './first/DrawerPage';
import { DrawerPanel } from './first/DrawerPanel';
import { LogPage } from './first/LogPage';
import { LogPanel } from './first/LogPanel';
import { Jar } from './Jar';
import type { FirstSceneProps, SceneProps } from './scene';
import { entriesOf, hasChanges, type State } from './store';

const picture = () => <Jar />;

const drawerProps = ({ state, send }: SceneProps, drawer: NonNullable<State['drawer']>) => ({
  draft: drawer.draft,
  isNew: drawer.isNew,
  choices: choicesFrom(state.products),
  section: drawer.section,
  onSection: (id: string) => send({ type: 'section', id }),
  skuId: drawer.skuId,
  onSku: (id: string) => send({ type: 'sku', id }),
  onChange: (draft: typeof drawer.draft) => send({ type: 'edit', draft }),
});

export function FirstLog({ state, send, onPicture }: FirstSceneProps) {
  const { products, drawer, isLogOpen } = state;
  function openLog(id: string) {
    send({ type: 'open-product', id });
    send({ type: 'open-log' });
  }
  return (
    <>
      <LogPage products={products} isBehind={isLogOpen} onHistory={openLog} onPicture={onPicture} />
      {isLogOpen && drawer && <LogPanel entries={entriesOf(state, drawer.draft)} picture={picture} onClose={() => send({ type: 'close-log' })} />}
    </>
  );
}

export function FirstDrawer(scene: SceneProps) {
  const { state, send, minutes } = scene;
  const { products, drawer } = state;
  function copy(id: string) {
    send({ type: 'open-product', id });
    send({ type: 'copy-product' });
  }
  return (
    <>
      <DrawerPage products={products} isBehind={!!drawer} onOpen={(id) => send({ type: 'open-product', id })} onAdd={() => send({ type: 'add-product' })} onCopy={copy} />
      {drawer && (
        <DrawerPanel {...drawerProps(scene, drawer)} isLeaving={!!drawer.question} onStay={() => send({ type: 'stay' })} onDrop={() => send({ type: 'discard' })} onSave={() => send({ type: 'save', minutes: minutes(), andClose: true })} />
      )}
    </>
  );
}

export function ShippedDrawer(scene: SceneProps) {
  const { state, send, minutes } = scene;
  const { drawer, isLogOpen, isExportOpen } = state;
  if (!drawer) return null;
  return (
    <>
      <ProductDrawer
        {...drawerProps(scene, drawer)}
        hasChanges={hasChanges(state)}
        isBehind={isExportOpen || isLogOpen || !!drawer.question}
        onSave={() => send({ type: 'save', minutes: minutes() })}
        onClose={() => send({ type: 'close-drawer' })}
        onCopy={() => send({ type: 'copy-product' })}
        onHistory={() => send({ type: 'open-log' })}
      />
      {isLogOpen && <HistoryPanel entries={entriesOf(state, drawer.draft)} picture={picture} onClose={() => send({ type: 'close-log' })} />}
    </>
  );
}

export function ShippedQuestion({ state, send, minutes }: SceneProps) {
  const { drawer } = state;
  if (!drawer?.question) return null;
  return (
    <SaveQuestion
      canSave={isComplete(drawer.draft)}
      onSave={() => send({ type: 'save', minutes: minutes(), andClose: true })}
      onDiscard={() => send({ type: 'discard' })}
      onStay={() => send({ type: 'stay' })}
    />
  );
}
