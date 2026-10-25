import { Fragment } from 'react';

/**
 * Werte aus Daten mit Trennzeichen („MCI V, 1. Obergeschoss, Universitätsstraße 7“), jeder für sich
 * isoliert (`<bdi>`): Ein arabischer oder hebräischer Gebäudename zöge sonst Komma, Ziffer und Punkt
 * des nächsten Werts auf seine Seite, aus „1. Obergeschoss“ wurde „1 ,… . Obergeschoss“ (Bug
 * INT-86). Leere Werte fallen weg, ohne hängendes Trennzeichen.
 */
export function JoinedValues({
  values,
  separator = ', ',
}: {
  values: readonly (string | null | undefined)[];
  separator?: string;
}) {
  const parts = values.filter((value): value is string => Boolean(value));
  return (
    <>
      {parts.map((value, index) => (
        <Fragment key={index}>
          {index > 0 && separator}
          <bdi>{value}</bdi>
        </Fragment>
      ))}
    </>
  );
}
