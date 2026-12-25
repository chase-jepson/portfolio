import './wizard.css';

interface SearchBoxProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export const SearchBox = ({ label, value, onChange }: SearchBoxProps) => (
  <input type="search" class="wz-search" aria-label={label} placeholder={`${label}…`} value={value} onInput={(event) => onChange(event.currentTarget.value)} />
);
