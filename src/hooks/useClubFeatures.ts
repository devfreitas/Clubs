import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { resolveFeatures, type ClubFeatures } from '../lib/clubFeatures';

/** Funcionalidades ligadas neste clube (padrão do tipo até carregar). */
export function useClubFeatures(clubId: string): ClubFeatures {
  const [features, setFeatures] = useState<ClubFeatures>(() => resolveFeatures(null, null));
  useEffect(() => {
    let alive = true;
    supabase
      .from('clubs')
      .select('type, features')
      .eq('id', clubId)
      .single()
      .then(({ data }) => {
        if (alive && data) setFeatures(resolveFeatures(data.type, data.features));
      });
    return () => {
      alive = false;
    };
  }, [clubId]);
  return features;
}
