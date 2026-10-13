import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <section aria-labelledby="notfound-heading">
      <h1 id="notfound-heading" className="text-3xl font-semibold text-ink">
        Seite nicht gefunden
      </h1>
      <p className="mt-2">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-accent underline underline-offset-4"
        >
          Zu den Räumen
        </Link>
      </p>
    </section>
  );
}
