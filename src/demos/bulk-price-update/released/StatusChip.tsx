import '../../kit/css/chips.css';
import type { ImportStatus } from '../logic/imports';

const COLORS: Partial<Record<ImportStatus, string>> = { Processing: 'k-pill--blue', Undoing: 'k-pill--blue', Completed: 'k-pill--green', 'Completed with Errors': 'k-pill--peach' };

export const StatusChip = ({ status }: { status: ImportStatus }) => <span class={`k-pill ${COLORS[status] ?? ''}`}>{status}</span>;
