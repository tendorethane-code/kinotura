// Sunrise and sunset, worked out on the device (NOAA's formula): a call sheet needs them and there may be no signal.

/** Name, latitude, longitude, hours from UTC. */
export const CITIES: [string, number, number, number][] = [
  ['Ambon', -3.695, 128.181, 9], ['Balikpapan', -1.268, 116.829, 8], ['Banda Aceh', 5.548, 95.324, 7], ['Bandar Lampung', -5.429, 105.262, 7], ['Bandung', -6.917, 107.619, 7], ['Banjarmasin', -3.319, 114.591, 8], ['Banyuwangi', -8.219, 114.369, 7], ['Batam', 1.045, 104.030, 7], ['Bekasi', -6.238, 106.976, 7], ['Bengkulu', -3.800, 102.266, 7], ['Bogor', -6.595, 106.816, 7], ['Cirebon', -6.732, 108.552, 7], ['Denpasar', -8.670, 115.213, 8], ['Depok', -6.402, 106.794, 7], ['Gorontalo', 0.544, 123.057, 8], ['Jakarta', -6.208, 106.846, 7], ['Jambi', -1.610, 103.613, 7], ['Jayapura', -2.533, 140.718, 9], ['Kendari', -3.998, 122.513, 8], ['Kupang', -10.178, 123.607, 8], ['Labuan Bajo', -8.497, 119.888, 8], ['Makassar', -5.148, 119.432, 8], ['Malang', -7.967, 112.633, 7], ['Manado', 1.475, 124.842, 8], ['Manokwari', -0.861, 134.062, 9], ['Mataram', -8.583, 116.117, 8], ['Medan', 3.595, 98.672, 7], ['Padang', -0.947, 100.417, 7], ['Palangka Raya', -2.216, 113.914, 7], ['Palembang', -2.976, 104.775, 7], ['Palu', -0.900, 119.870, 8], ['Pekanbaru', 0.507, 101.448, 7], ['Pontianak', -0.026, 109.343, 7], ['Purwokerto', -7.424, 109.230, 7], ['Samarinda', -0.502, 117.154, 8], ['Semarang', -6.967, 110.420, 7], ['Serang', -6.120, 106.150, 7], ['Sorong', -0.876, 131.256, 9], ['Sumba (Waingapu)', -9.656, 120.264, 8], ['Surabaya', -7.257, 112.752, 7], ['Surakarta', -7.575, 110.824, 7], ['Tangerang', -6.178, 106.630, 7], ['Ternate', 0.790, 127.384, 9], ['Yogyakarta', -7.797, 110.370, 7],
];

const rad = Math.PI / 180;

/** "05:41" and "18:12" local time. Null where the sun does not rise or set. */
export function sunTimes(lat: number, lon: number, tz: number, date: string): { rise: string; set: string } | null {
  const [y, m, d] = date.split('-').map(Number);
  if (!y || !m || !d) return null;
  const jd = Date.UTC(y, m - 1, d, 12 - tz) / 86_400_000 + 2440587.5;
  const t = (jd - 2451545) / 36525;
  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360;
  const g = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const c = Math.sin(g * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) + Math.sin(2 * g * rad) * (0.019993 - 0.000101 * t) + Math.sin(3 * g * rad) * 0.000289;
  const omega = 125.04 - 1934.136 * t;
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(omega * rad);
  const eps = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60 + 0.00256 * Math.cos(omega * rad);
  const decl = Math.asin(Math.sin(eps * rad) * Math.sin(lambda * rad));
  const k = Math.tan((eps * rad) / 2) ** 2;
  const eq = (4 / rad) * (k * Math.sin(2 * l0 * rad) - 2 * e * Math.sin(g * rad) + 4 * e * k * Math.sin(g * rad) * Math.cos(2 * l0 * rad) - 0.5 * k * k * Math.sin(4 * l0 * rad) - 1.25 * e * e * Math.sin(2 * g * rad));
  const cos = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(decl)) - Math.tan(lat * rad) * Math.tan(decl);
  if (Math.abs(cos) > 1) return null;
  const ha = Math.acos(cos) / rad;
  const noon = 720 - 4 * lon - eq + tz * 60;
  const show = (min: number) => {
    const x = (Math.round(min) + 1440) % 1440;
    return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
  };
  return { rise: show(noon - 4 * ha), set: show(noon + 4 * ha) };
}

export function sunOf(city: string | undefined, date: string | undefined): { rise: string; set: string } | null {
  const c = CITIES.find(([n]) => n === city);
  return c && date ? sunTimes(c[1], c[2], c[3], date) : null;
}
