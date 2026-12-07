import { useIcon } from '../icons';
import s_ from './SystemBars.module.css';

/**
 * The Android status bar and navigation bar from the Figma frames (Material 3 "Status bar",
 * "Navigation bars"). Shown on the preview phone; a real phone draws its own, and the page
 * leaves room for them with the safe-area insets instead (App.tsx).
 */
export function StatusBar() {
  const icon = useIcon();
  return (
    <div className={s_.status} aria-hidden="true">
      <span className={s_.time}>9:30</span>
      <span className={s_.icons}>
        <img className={s_.wifi} src={icon('/assets/icons/status-wifi.svg')} width={16} height={16} alt="" />
        <img src={icon('/assets/icons/status-cell.svg')} width={16} height={16} alt="" />
        <img src={icon('/assets/icons/status-battery.svg')} width={16} height={16} alt="" />
      </span>
    </div>
  );
}

export function NavBar() {
  return (
    <div className={s_.nav} aria-hidden="true">
      <span className={s_.handle} />
    </div>
  );
}
