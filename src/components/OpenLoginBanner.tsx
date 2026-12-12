import { DEMO_MODE } from "@/lib/demo";

import { DemoBanner } from "./DemoBanner";
import styles from "./OpenLoginBanner.module.css";

/* One quiet line on every page while the backend is in open login mode. The
 * demo build adds that its data is synthetic and offers a reset. */
export function OpenLoginBanner() {
  if (DEMO_MODE) {
    return <DemoBanner />;
  }
  return (
    <header className={styles.banner} aria-label="Login mode">
      Demo login: anyone can sign in.
    </header>
  );
}
