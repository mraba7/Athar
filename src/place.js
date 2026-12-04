// Where the visitor roughly is, without asking: the phone's time zone names a city. Used for
// prayer times and for «شخص من جدة» in other people's trees. Saudi Arabia is one time zone,
// so there the visitor picks their city (the choice is kept by the store). No DOM here.
import { lang } from './i18n.js';

// time zone → [country, Arabic city, latitude, longitude]
const ZONES = {
  'Asia/Riyadh': ['SA', 'الرياض', 24.7136, 46.6753],
  'Asia/Kuwait': ['KW', 'الكويت', 29.3759, 47.9774],
  'Asia/Bahrain': ['BH', 'المنامة', 26.2285, 50.586],
  'Asia/Qatar': ['QA', 'الدوحة', 25.2854, 51.531],
  'Asia/Dubai': ['AE', 'دبي', 25.2048, 55.2708],
  'Asia/Muscat': ['OM', 'مسقط', 23.588, 58.3829],
  'Asia/Aden': ['YE', 'صنعاء', 15.3694, 44.191],
  'Asia/Baghdad': ['IQ', 'بغداد', 33.3152, 44.3661],
  'Asia/Amman': ['JO', 'عمّان', 31.9454, 35.9284],
  'Asia/Damascus': ['SY', 'دمشق', 33.5138, 36.2765],
  'Asia/Beirut': ['LB', 'بيروت', 33.8938, 35.5018],
  'Asia/Gaza': ['PS', 'غزة', 31.5017, 34.4668],
  'Asia/Hebron': ['PS', 'الخليل', 31.5326, 35.0998],
  'Asia/Jerusalem': ['PS', 'القدس', 31.7683, 35.2137],
  'Africa/Cairo': ['EG', 'القاهرة', 30.0444, 31.2357],
  'Africa/Khartoum': ['SD', 'الخرطوم', 15.5007, 32.5599],
  'Africa/Tripoli': ['LY', 'طرابلس', 32.8872, 13.1913],
  'Africa/Tunis': ['TN', 'تونس', 36.8065, 10.1815],
  'Africa/Algiers': ['DZ', 'الجزائر', 36.7538, 3.0588],
  'Africa/Casablanca': ['MA', 'الدار البيضاء', 33.5731, -7.5898],
  'Africa/Nouakchott': ['MR', 'نواكشوط', 18.0735, -15.9582],
  'Africa/Mogadishu': ['SO', 'مقديشو', 2.0469, 45.3182],
  'Africa/Djibouti': ['DJ', 'جيبوتي', 11.5721, 43.1456],
  'Africa/Lagos': ['NG', 'لاغوس', 6.5244, 3.3792],
  'Africa/Dakar': ['SN', 'داكار', 14.7167, -17.4677],
  'Africa/Nairobi': ['KE', 'نيروبي', -1.2921, 36.8219],
  'Africa/Addis_Ababa': ['ET', 'أديس أبابا', 9.03, 38.74],
  'Africa/Johannesburg': ['ZA', 'جوهانسبرغ', -26.2041, 28.0473],
  'Europe/Istanbul': ['TR', 'إسطنبول', 41.0082, 28.9784],
  'Asia/Tehran': ['IR', 'طهران', 35.6892, 51.389],
  'Asia/Karachi': ['PK', 'كراتشي', 24.8607, 67.0011],
  'Asia/Kabul': ['AF', 'كابل', 34.5553, 69.2075],
  'Asia/Kolkata': ['IN', 'دلهي', 28.6139, 77.209],
  'Asia/Calcutta': ['IN', 'دلهي', 28.6139, 77.209],
  'Asia/Dhaka': ['BD', 'دكا', 23.8103, 90.4125],
  'Asia/Colombo': ['LK', 'كولومبو', 6.9271, 79.8612],
  'Indian/Maldives': ['MV', 'ماليه', 4.1755, 73.5093],
  'Asia/Jakarta': ['ID', 'جاكرتا', -6.2088, 106.8456],
  'Asia/Makassar': ['ID', 'مكاسر', -5.1477, 119.4327],
  'Asia/Kuala_Lumpur': ['MY', 'كوالالمبور', 3.139, 101.6869],
  'Asia/Singapore': ['SG', 'سنغافورة', 1.3521, 103.8198],
  'Asia/Brunei': ['BN', 'بندر سري بكاوان', 4.9031, 114.9398],
  'Asia/Manila': ['PH', 'مانيلا', 14.5995, 120.9842],
  'Asia/Bangkok': ['TH', 'بانكوك', 13.7563, 100.5018],
  'Asia/Tashkent': ['UZ', 'طشقند', 41.2995, 69.2401],
  'Asia/Almaty': ['KZ', 'ألماتي', 43.222, 76.8512],
  'Asia/Baku': ['AZ', 'باكو', 40.4093, 49.8671],
  'Asia/Shanghai': ['CN', 'بكين', 39.9042, 116.4074],
  'Asia/Tokyo': ['JP', 'طوكيو', 35.6762, 139.6503],
  'Asia/Seoul': ['KR', 'سيول', 37.5665, 126.978],
  'Europe/London': ['GB', 'لندن', 51.5072, -0.1276],
  'Europe/Dublin': ['IE', 'دبلن', 53.3498, -6.2603],
  'Europe/Paris': ['FR', 'باريس', 48.8566, 2.3522],
  'Europe/Brussels': ['BE', 'بروكسل', 50.8503, 4.3517],
  'Europe/Amsterdam': ['NL', 'أمستردام', 52.3676, 4.9041],
  'Europe/Berlin': ['DE', 'برلين', 52.52, 13.405],
  'Europe/Vienna': ['AT', 'فيينا', 48.2082, 16.3738],
  'Europe/Zurich': ['CH', 'زيورخ', 47.3769, 8.5417],
  'Europe/Rome': ['IT', 'روما', 41.9028, 12.4964],
  'Europe/Madrid': ['ES', 'مدريد', 40.4168, -3.7038],
  'Europe/Stockholm': ['SE', 'ستوكهولم', 59.3293, 18.0686],
  'Europe/Oslo': ['NO', 'أوسلو', 59.9139, 10.7522],
  'Europe/Copenhagen': ['DK', 'كوبنهاغن', 55.6761, 12.5683],
  'Europe/Sarajevo': ['BA', 'سراييفو', 43.8563, 18.4131],
  'Europe/Moscow': ['RU', 'موسكو', 55.7558, 37.6173],
  'America/New_York': ['US', 'نيويورك', 40.7128, -74.006],
  'America/Detroit': ['US', 'ديترويت', 42.3314, -83.0458],
  'America/Chicago': ['US', 'شيكاغو', 41.8781, -87.6298],
  'America/Denver': ['US', 'دنفر', 39.7392, -104.9903],
  'America/Los_Angeles': ['US', 'لوس أنجلوس', 34.0522, -118.2437],
  'America/Toronto': ['CA', 'تورنتو', 43.6532, -79.3832],
  'America/Vancouver': ['CA', 'فانكوفر', 49.2827, -123.1207],
  'America/Sao_Paulo': ['BR', 'ساو باولو', -23.5505, -46.6333],
  'Australia/Sydney': ['AU', 'سيدني', -33.8688, 151.2093],
  'Australia/Melbourne': ['AU', 'ملبورن', -37.8136, 144.9631],
};

/** Saudi cities offered to choose from (one time zone covers the whole country). */
export const SA_CITIES = [
  ['مكة المكرمة', 21.3891, 39.8579], ['المدينة المنورة', 24.4686, 39.6142], ['الرياض', 24.7136, 46.6753],
  ['جدة', 21.4858, 39.1925], ['الدمام', 26.4207, 50.0888], ['الخبر', 26.2172, 50.1971],
  ['الطائف', 21.2854, 40.4152], ['بريدة', 26.326, 43.975], ['تبوك', 28.3835, 36.5662],
  ['حائل', 27.5114, 41.7208], ['أبها', 18.2164, 42.5053], ['خميس مشيط', 18.3093, 42.7296],
  ['جازان', 16.8892, 42.5511], ['نجران', 17.5656, 44.2289], ['ينبع', 24.0895, 38.0618],
  ['الأحساء', 25.3833, 49.5864], ['الجبيل', 27.0174, 49.6225], ['الباحة', 20.0129, 41.4677],
  ['عرعر', 30.9753, 41.0381], ['سكاكا', 29.9697, 40.2064], ['القريات', 31.3318, 37.3428],
];

/** City names are stored in Arabic (also on the server); this is how one is shown. */
const CITY_EN = {"الرياض": "Riyadh", "الكويت": "Kuwait", "المنامة": "Manama", "الدوحة": "Doha", "دبي": "Dubai", "مسقط": "Muscat", "صنعاء": "Sana'a", "بغداد": "Baghdad", "عمّان": "Amman", "دمشق": "Damascus", "بيروت": "Beirut", "غزة": "Gaza", "الخليل": "Hebron", "القدس": "Jerusalem", "القاهرة": "Cairo", "الخرطوم": "Khartoum", "طرابلس": "Tripoli", "تونس": "Tunis", "الجزائر": "Algiers", "الدار البيضاء": "Casablanca", "نواكشوط": "Nouakchott", "مقديشو": "Mogadishu", "جيبوتي": "Djibouti", "لاغوس": "Lagos", "داكار": "Dakar", "نيروبي": "Nairobi", "أديس أبابا": "Addis Ababa", "جوهانسبرغ": "Johannesburg", "إسطنبول": "Istanbul", "طهران": "Tehran", "كراتشي": "Karachi", "كابل": "Kabul", "دلهي": "Delhi", "دكا": "Dhaka", "كولومبو": "Colombo", "ماليه": "Malé", "جاكرتا": "Jakarta", "مكاسر": "Makassar", "كوالالمبور": "Kuala Lumpur", "سنغافورة": "Singapore", "بندر سري بكاوان": "Bandar Seri Begawan", "مانيلا": "Manila", "بانكوك": "Bangkok", "طشقند": "Tashkent", "ألماتي": "Almaty", "باكو": "Baku", "بكين": "Beijing", "طوكيو": "Tokyo", "سيول": "Seoul", "لندن": "London", "دبلن": "Dublin", "باريس": "Paris", "بروكسل": "Brussels", "أمستردام": "Amsterdam", "برلين": "Berlin", "فيينا": "Vienna", "زيورخ": "Zurich", "روما": "Rome", "مدريد": "Madrid", "ستوكهولم": "Stockholm", "أوسلو": "Oslo", "كوبنهاغن": "Copenhagen", "سراييفو": "Sarajevo", "موسكو": "Moscow", "نيويورك": "New York", "ديترويت": "Detroit", "شيكاغو": "Chicago", "دنفر": "Denver", "لوس أنجلوس": "Los Angeles", "تورنتو": "Toronto", "فانكوفر": "Vancouver", "ساو باولو": "São Paulo", "سيدني": "Sydney", "ملبورن": "Melbourne", "مكة المكرمة": "Makkah", "المدينة المنورة": "Madinah", "جدة": "Jeddah", "الدمام": "Dammam", "الخبر": "Khobar", "الطائف": "Taif", "بريدة": "Buraydah", "تبوك": "Tabuk", "حائل": "Ha'il", "أبها": "Abha", "خميس مشيط": "Khamis Mushait", "جازان": "Jazan", "نجران": "Najran", "ينبع": "Yanbu", "الأحساء": "Al-Ahsa", "الجبيل": "Jubail", "الباحة": "Al-Baha", "عرعر": "Arar", "سكاكا": "Sakaka", "القريات": "Qurayyat"};
export const cityLabel = c => (lang === 'en' ? CITY_EN[c] ?? c : c);

export const zoneOf = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { return ''; } };

/**
 * My place: { cc, city, lat, lng, tz, pick } or null when the time zone is unknown.
 * `chosen` is a Saudi city name the visitor picked; `pick` says the country offers a choice.
 */
export function placeOf(tz = zoneOf(), chosen = '') {
  const z = ZONES[tz];
  if (!z) return null;
  const place = { cc: z[0], city: z[1], lat: z[2], lng: z[3], tz, pick: z[0] === 'SA' };
  const c = place.pick && SA_CITIES.find(x => x[0] === chosen);
  return c ? { ...place, city: c[0], lat: c[1], lng: c[2] } : place;
}

/** A country code as its flag (two regional-indicator letters). */
export const flag = cc => /^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map(c => 0x1F1A5 + c.charCodeAt(0))) : '';
