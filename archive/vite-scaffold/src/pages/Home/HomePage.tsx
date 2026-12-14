import { Button } from '@/components/Button/Button'
import styles from './HomePage.module.css'

export function HomePage() {
  return (
    <section className={`container ${styles.hero}`}>
      <h1 className={styles.title}>MEYROVA</h1>
      <p className={styles.subtitle}>Каркас прототипа готов. Здесь будет главная страница.</p>
      <Button>Начать</Button>
    </section>
  )
}
