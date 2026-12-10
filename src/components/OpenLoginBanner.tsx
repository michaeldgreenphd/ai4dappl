import styles from "./OpenLoginBanner.module.css";

/* One quiet line on every page while the backend is in open login mode. */
export function OpenLoginBanner() {
  return <p className={styles.banner}>Demo login: anyone can sign in.</p>;
}
