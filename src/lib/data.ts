export const LAN = [
  'Blekinge','Dalarna','Gotland','Gävleborg','Halland','Jämtland','Jönköping','Kalmar',
  'Kronoberg','Norrbotten','Skåne','Stockholm','Södermanland','Uppsala','Värmland',
  'Västerbotten','Västernorrland','Västmanland','Västra Götaland','Örebro','Östergötland',
] as const;

export const BRANSCHER = [
  'Bygg & hantverk','Fastigheter','Handel & e-handel','Hotell, restaurang & café','IT & tech',
  'Industri & tillverkning','Juridik & ekonomi','Konsult & rådgivning','Kreativt & media',
  'Lantbruk & skog','Marknadsföring & reklam','Skönhet & hälsa','Transport & logistik',
  'Utbildning','Vård & omsorg','Övriga tjänster',
] as const;

export const ANSTALLDA = ['1','2-4','5-9','10-19','20-49','50-249','250+'] as const;

export type Company = {
  id: string; namn: string; slug: string; orgnr_publik: string | null; orgnr?: string; bransch: string; lan: string;
  ort: string | null; startar: number | null; anstallda: string | null; beskrivning: string | null;
  webb: string | null; epost: string | null; telefon: string | null; status: string;
  created_at: string; updated_at: string;
};

/** Normaliserar till ÅÅMMDD-NNNN och kontrollerar Luhn. Returnerar null om ogiltigt. */
export function normOrgnr(input: string): string | null {
  let d = (input || '').replace(/\D/g, '');
  if (d.length === 12) d = d.slice(2);
  if (d.length !== 10) return null;
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    let n = Number(d[i]) * (i % 2 === 0 ? 2 : 1);
    if (n > 9) n -= 9;
    sum += n;
  }
  if (sum % 10 !== 0) return null;
  return `${d.slice(0, 6)}-${d.slice(6)}`;
}

/** Ett personnummer har månad 01–12 på plats 3–4; aktiebolag m.fl. har 20+ (juridisk person). */
export function arJuridiskPerson(orgnr: string): boolean {
  return Number(orgnr.slice(2, 4)) >= 20;
}

export function normUrl(u: string): string {
  const t = (u || '').trim();
  if (!t) return '';
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

export function aldersText(startar: number | null): string {
  if (!startar) return '';
  const ar = new Date().getFullYear() - startar;
  return ar <= 0 ? 'Startat i år' : `${ar} år i drift`;
}

export const INTRESSEN = [
  'Företagsregister',
  'Nätverksträffar',
  'Guider om regler & ekonomi',
  'Förmåner & rabatter',
  'Reportage om mitt företag',
  'Uppdrag & upphandlingar',
] as const;
