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

  const pieces = name.split(/\s*(?:\/|,)\s*/).filter(Boolean);
  return <>{pieces.map((piece, index) => {
    const agency = agencies.find(item => item.name.toLocaleLowerCase() === piece.toLocaleLowerCase());
    return agency
      ? <Link key={agency.id} to={`/agencies/${encodeURIComponent(agency.id)}`}>{piece}{index < pieces.length - 1 ? ' / ' : ''}</Link>
      : <span key={`agency-${index}`}>{piece}{index < pieces.length - 1 ? ' / ' : ''}</span>;
  })}</>;
}

type IdolAgencyRelationLink = { agencyId: string; agencyName?: string; relationshipType: string; context?: string; endDate?: string };

export function IdolAgencyLinks({ name, relationships, groupName }: { name: string; relationships?: IdolAgencyRelationLink[]; groupName: string }) {
  const activeRelations = relationships?.filter((relation) => !relation.endDate && relation.agencyName);
  if (!activeRelations?.length) return <AgencyNameLinks name={name} />;

  return <>{activeRelations.map((relation, index) => <span key={`${relation.agencyId}-${index}`}>
    <AgencyNameLinks name={relation.agencyName!} />
    {(relation.context || (relation.relationshipType === 'group_activity' ? `Групповая деятельность ${groupName}` : '')) && <span className="agency-relation-context"> — {relation.context || `Групповая деятельность ${groupName}`}</span>}
    {index < activeRelations.length - 1 ? ' / ' : ''}
  </span>)}</>;
}
