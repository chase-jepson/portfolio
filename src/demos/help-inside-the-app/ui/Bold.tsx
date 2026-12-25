import { boldParts } from '../logic/tour';

export const Bold = ({ text }: { text: string }) => <>{boldParts(text).map((part, index) => (index % 2 ? <b key={index}>{part}</b> : part))}</>;
