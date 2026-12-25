import { useEffect } from 'preact/hooks';
import { BrandApp } from './app/BrandApp';

export function App() {
  useEffect(() => {
    document.documentElement.dataset.ready = 'true';
  }, []);
  return (
    <div class="s-page k-readable">
      <h1 class="k-hidden">Brand cleanup demo</h1>
      <BrandApp />
    </div>
  );
}
