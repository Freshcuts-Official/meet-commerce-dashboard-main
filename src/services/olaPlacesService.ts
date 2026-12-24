import { apiClient } from './apiClient';

/**
 * Address search through our own API, which holds the Ola Maps key. Every call
 * resolves to null when the map service is off or failing: the forms stay
 * usable by typing.
 */
export interface PlaceSuggestion {
  id: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
}

export interface PlaceAddress {
  street: string;
  city: string;
  state: string;
  pincode: string;
}

interface ReverseResult {
  results?: {
    formatted_address?: string;
    address_components?: { long_name?: string; types?: string[] }[];
  }[];
}

export function parseReverseGeocode(result: ReverseResult | null): PlaceAddress | null {
  const first = result?.results?.[0];
  if (!first) return null;
  const get = (...types: string[]) => {
    for (const type of types) {
      const hit = first.address_components?.find((c) => c.types?.includes(type))?.long_name?.trim();
      if (hit) return hit;
    }
    return '';
  };
  const area = get('sublocality', 'sublocality_level_1', 'neighborhood');
  const road = [get('street_number'), get('route')].filter(Boolean).join(' ');
  return {
    street: [road, area].filter(Boolean).join(', ') || (first.formatted_address ?? '').split(',').slice(0, 2).join(',').trim(),
    city: get('locality', 'administrative_area_level_2'),
    state: get('administrative_area_level_1'),
    pincode: get('postal_code').replace(/\D/g, '').slice(0, 6),
  };
}

export const olaPlacesService = {
  async search(input: string, near?: { lat: number; lng: number } | null): Promise<PlaceSuggestion[] | null> {
    try {
      const res = await apiClient.get<{ configured: boolean; suggestions: PlaceSuggestion[] | null }>(
        '/api/v1/maps/ola/autocomplete',
        { input, lat: near?.lat, lng: near?.lng },
      );
      return res.data?.configured ? res.data.suggestions : null;
    } catch {
      return null;
    }
  },

  async addressAt(lat: number, lng: number): Promise<PlaceAddress | null> {
    try {
      const res = await apiClient.get<{ configured: boolean; result: ReverseResult | null }>(
        '/api/v1/maps/ola/reverse-geocode',
        { lat, lng },
      );
      return parseReverseGeocode(res.data?.result ?? null);
    } catch {
      return null;
    }
  },
};
