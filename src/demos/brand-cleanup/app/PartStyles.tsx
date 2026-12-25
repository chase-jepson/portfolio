import styles from '../css/parts.css?inline';

export const PartStyles = () => <style data-parts dangerouslySetInnerHTML={{ __html: styles }} />;
