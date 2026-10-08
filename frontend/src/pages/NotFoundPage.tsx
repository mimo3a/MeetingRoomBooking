import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section aria-labelledby="notfound-heading">
      <h1 id="notfound-heading" className="text-2xl font-bold">
        Seite nicht gefunden
      </h1>
      <p className="mt-2">
        <Link to="/" className="text-brand underline">
          Zur Raumübersicht
        </Link>
      </p>
    </section>
  );
}
