import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type Agency = { id: string; name: string };

export function AgencyNameLinks({ name }: { name: string }) {
  const [agencies, setAgencies] = useState<Agency[]>([]);

  useEffect(() => {
    let active = true;
    void fetch('/api/agencies')
      .then(response => response.ok ? response.json() as Promise<Agency[]> : [])
      .then(rows => { if (active) setAgencies(rows); })
      .catch(() => undefined);
    return () => { active = false; };
  }, []);

  const pieces = name.split(/(\s\/\s)/g);
  return <>{pieces.map((piece, index) => {
    if (piece === ' / ') return <span key={`separator-${index}`}>{piece}</span>;
    const agency = agencies.find(item => item.name.toLocaleLowerCase() === piece.trim().toLocaleLowerCase());
    return agency
      ? <Link key={agency.id} to={`/agencies/${encodeURIComponent(agency.id)}`}>{piece}</Link>
      : <span key={`agency-${index}`}>{piece}</span>;
  })}</>;
}
