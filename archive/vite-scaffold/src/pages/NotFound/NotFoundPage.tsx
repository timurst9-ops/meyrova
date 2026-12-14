import { Link } from 'react-router-dom'

export function NotFoundPage() {
  return (
    <section className="container" style={{ paddingBlock: 'var(--space-16)' }}>
      <h1>404</h1>
      <p>Страница не найдена. <Link to="/" style={{ textDecoration: 'underline' }}>На главную</Link></p>
    </section>
  )
}
