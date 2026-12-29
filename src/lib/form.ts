// Klienthjälp för företagsformulären.
import { normOrgnr, normUrl } from './data';

export const FALT = ['namn', 'orgnr', 'bransch', 'lan', 'ort', 'startar', 'anstallda', 'beskrivning', 'webb', 'epost', 'telefon'] as const;

export type Foretagsdata = Record<(typeof FALT)[number], string>;

/** Läser och validerar. Kastar Error med svenskt meddelande vid fel. */
export function lasForetag(form: HTMLFormElement): Foretagsdata {
  const fd = new FormData(form);
  const d = {} as Foretagsdata;
  for (const k of FALT) d[k] = String(fd.get(k) ?? '').trim();
  const orgnr = normOrgnr(d.orgnr);
  if (!orgnr) throw new Error('Organisationsnumret ser inte giltigt ut. Skriv 10 siffror, t.ex. 556677-8899.');
  d.orgnr = orgnr;
  if (d.webb) d.webb = normUrl(d.webb);
  if (d.startar && (Number(d.startar) < 1800 || Number(d.startar) > new Date().getFullYear()))
    throw new Error('Startåret ser inte rätt ut.');
  return d;
}

/** Till databasrad: tomma fält blir null. */
export function tillRad(d: Foretagsdata) {
  const r: Record<string, string | number | null> = {};
  for (const k of FALT) r[k] = d[k] === '' ? null : d[k];
  r.startar = d.startar ? Number(d.startar) : null;
  return r;
}

export function fyllForetag(form: HTMLFormElement, rad: Record<string, unknown>) {
  for (const k of FALT) {
    const el = form.elements.namedItem(k) as HTMLInputElement | null;
    if (el && rad[k] != null) el.value = String(rad[k]);
  }
}

export function visa(el: HTMLElement, typ: 'ok' | 'err' | 'info', text: string) {
  el.className = `msg ${typ}`;
  el.textContent = text;
  el.hidden = false;
  el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

export function svenskaFel(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('already registered') || m.includes('already been registered')) return 'Det finns redan ett konto med den e-postadressen. Logga in i stället.';
  if (m.includes('invalid login')) return 'Fel e-post eller lösenord.';
  if (m.includes('email not confirmed')) return 'Du behöver bekräfta din e-post först. Kolla inkorgen (och skräpposten).';
  if (m.includes('password') && m.includes('characters')) return 'Lösenordet måste vara minst 8 tecken.';
  if (m.includes('duplicate key') && m.includes('orgnr')) return 'Det organisationsnumret finns redan i registret. Kontakta oss om det är ditt företag.';
  if (m.includes('rate limit')) return 'För många försök. Vänta en stund och prova igen.';
  return msg;
}
