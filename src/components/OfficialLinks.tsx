import type { ReactNode } from 'react';
import { Globe2, Instagram, Music2, Youtube } from 'lucide-react';

type OfficialLinksProps = {
  youtube?: string;
  instagram?: string;
  tiktok?: string;
  website?: string;
  socials?: boolean;
};

function OfficialLink({ href, label, children }: { href?: string; label: string; children: ReactNode }) {
  const className = 'official-source-button';
  return href
    ? <a className={className} href={href} target="_blank" rel="noreferrer" aria-label={label} title={label}>{children}</a>
    : <button className={className} type="button" disabled aria-label={`${label}: ссылка пока не добавлена`} title={`${label}: ссылка пока не добавлена`}>{children}</button>;
}

export function OfficialLinks({ youtube, instagram, tiktok, website, socials = true }: OfficialLinksProps) {
  return <div className="official-links" aria-label="Официальные источники">
    {socials && <>
      <OfficialLink href={youtube} label="Официальный YouTube"><Youtube size={23}/></OfficialLink>
      <OfficialLink href={instagram} label="Официальный Instagram"><Instagram size={23}/></OfficialLink>
      <OfficialLink href={tiktok} label="Официальный TikTok"><Music2 size={21}/></OfficialLink>
    </>}
    {website !== undefined && <OfficialLink href={website || undefined} label="Официальный сайт"><Globe2 size={22}/></OfficialLink>}
  </div>;
}
