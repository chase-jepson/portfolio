export function Guide({ phonetic, isExtra = false }: { phonetic: string; isExtra?: boolean }) {
  return (
    <p class={isExtra ? 'tt-guide is-extra' : 'tt-guide'}>
      {phonetic.split(' ').map((word, i) => (
        <span key={i}>{word} </span>
      ))}
    </p>
  );
}
