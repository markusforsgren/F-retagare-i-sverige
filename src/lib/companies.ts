// Körs vid bygget: hämtar godkända företag så att register och profiler blir statiska, snabba sidor.
import { supabase } from './supabase';
import type { Company } from './data';

export const PUBLIKA_FALT =
  'id,namn,slug,orgnr_publik,bransch,lan,ort,startar,anstallda,beskrivning,webb,epost,telefon,status,created_at,updated_at';

let cache: Company[] | null = null;

export async function godkandaForetag(): Promise<Company[]> {
  if (cache) return cache;
  if (!supabase) { console.warn('[FiS] Supabase saknas – bygger utan företag.'); return (cache = []); }
  const { data, error } = await supabase
    .from('companies')
    .select(PUBLIKA_FALT)
    .eq('status', 'approved')
    .order('namn');
  if (error) { console.error('[FiS] Kunde inte hämta företag:', error.message); return (cache = []); }
  return (cache = (data ?? []) as Company[]);
}
