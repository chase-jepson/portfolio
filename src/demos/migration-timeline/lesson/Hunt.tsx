import { useState } from 'preact/hooks';

interface Props {
  sent: readonly string[];
  lost: readonly string[];
  onFound: () => void;
}

export function Hunt({ sent, lost, onFound }: Props) {
  const [picked, setPicked] = useState<readonly string[]>([]);
  const [said, setSaid] = useState('');
  const pick = (name: string) => {
    const next = [...new Set([...picked, name])];
    setPicked(next);
    const left = lost.filter((each) => !next.includes(each)).length;
    setSaid(!lost.includes(name) ? `${name} is in the results.` : left > 0 ? `${name} is gone. One more.` : '');
    if (left === 0) onFound();
  };
  return (
    <div class="coach hunt" data-tone="wrong">
      <p class="coach-lead">It succeeded. Two products are gone.</p>
      <p>{`${sent.length} went in, ${sent.length - lost.length} came out. Which two are missing?`}</p>
      <div class="hunt-names" role="group" aria-label="Products the store sent">
        {sent.map((name) => (
          <button key={name} type="button" disabled={picked.includes(name)} data-lost={(picked.includes(name) && lost.includes(name)) || undefined} onClick={() => pick(name)}>{name}</button>
        ))}
      </div>
      <p class="hunt-said" role="status">{said}</p>
    </div>
  );
}
