import { PRODUCT_NAME } from "@/lib/brand";

import styles from "./Wordmark.module.css";

/*
 * The product name as it is set in the sidebar and on the login page. The
 * name stands in the strong weight and its last word, "AI", in the regular
 * weight. It is type only: the product has no logo.
 */
export function Wordmark() {
  const words = PRODUCT_NAME.split(" ");
  const last = words.pop();
  return (
    <span className={styles.wordmark}>
      {words.join(" ")} <span className={styles.last}>{last}</span>
    </span>
  );
}
