import { describe, expect, it } from 'vitest';
import { emptyStoreForm, fillSeries, friendlyError, storeStepErrors, toCreateInput } from '@/lib/stores';
import { ApiError } from '@/services/apiClient';
import { parseReverseGeocode } from '@/services/olaPlacesService';

const form = {
  ...emptyStoreForm(), name: ' Salt Lake ', street: '1 Rd', city: 'Kolkata', state: 'West Bengal', pincode: '700091', lat: 22.58, lng: 88.41,
};

describe('add store', () => {
  it('accepts a store with only the needed fields', () => {
    expect(storeStepErrors(form)).toEqual([{}, {}, {}]);
  });

  it('names the problem on the step it belongs to', () => {
    const [basics, location, delivery] = storeStepErrors({ ...emptyStoreForm(), email: 'x', radius: '' });
    expect(Object.keys(basics)).toEqual(['name', 'email']);
    expect(Object.keys(location)).toEqual(['lat', 'street', 'city', 'state', 'pincode']);
    expect(Object.keys(delivery)).toEqual(['radius']);
  });

  it('starts paused and always serves its own PIN once', () => {
    expect(toCreateInput({ ...form, pincodes: ['700091', '700064'] })).toMatchObject({
      name: 'Salt Lake', is_active: false, serviceable_pincodes: ['700091', '700064'], delivery_radius_km: 5,
    });
  });

  it('a PIN-only store does not need a distance', () => {
    const pinOnly = { ...form, pincodeOnly: true, radius: '' };
    expect(storeStepErrors(pinOnly)[2]).toEqual({});
    expect(toCreateInput(pinOnly)).not.toHaveProperty('delivery_radius_km');
  });
});

describe('fillSeries', () => {
  it('shows quiet days as zero, on Indian dates', () => {
    const points = fillSeries(
      [{ bucket: '2026-12-23T00:00', orders: 2, net_revenue: 900 }],
      { from: '2026-12-21T18:30:00.000Z', to: '2026-12-24T18:30:00.000Z', bucket: 'day' },
      new Date('2026-12-24T06:00:00Z'),
    );
    expect(points.map((p) => [p.label, p.sales])).toEqual([['22 Dec', 0], ['23 Dec', 900], ['24 Dec', 0]]);
  });
});

describe('friendlyError', () => {
  it('never shows a technical message', () => {
    expect(friendlyError(new ApiError('lat: Expected number', { status: 400, code: 'VALIDATION_ERROR' }), 'Try again.')).toBe('Try again.');
    expect(friendlyError(new ApiError('This person already works at this store', { status: 400, code: 'STAFF_ALREADY_ASSIGNED' }), 'x')).toMatch(/already works/);
  });
});

describe('parseReverseGeocode', () => {
  it('reads the address parts', () => {
    const part = (long_name: string, ...types: string[]) => ({ long_name, types });
    expect(parseReverseGeocode({
      results: [{ address_components: [part('Park Street', 'route'), part('Taltala', 'sublocality'), part('Kolkata', 'locality'), part('West Bengal', 'administrative_area_level_1'), part('700016', 'postal_code')] }],
    })).toEqual({ street: 'Park Street, Taltala', city: 'Kolkata', state: 'West Bengal', pincode: '700016' });
    expect(parseReverseGeocode({ results: [] })).toBeNull();
  });
});
