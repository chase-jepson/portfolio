import { useEffect, useState } from 'preact/hooks';

const PHONE = '(max-width: 640px)';

export function useIsPhone(): boolean {
  const [isPhone, setPhone] = useState(() => typeof matchMedia === 'function' && matchMedia(PHONE).matches);
  useEffect(() => {
    const query = matchMedia(PHONE);
    const update = () => setPhone(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return isPhone;
}
