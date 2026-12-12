import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section className="narrow">
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go back to the item list</Link>
      </p>
    </section>
  );
}
