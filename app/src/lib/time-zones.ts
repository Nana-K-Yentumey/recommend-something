// The time zones of the countries in regions.ts: zone.tab of the IANA time zone
// database, version 2026d, with the older names that some phones and browsers still
// give (Unicode CLDR). Kosovo has none of its own, so it has the one it uses.
export const TIME_ZONES: Readonly<Record<string, string>> = {
  AD: "Europe/Andorra",
  AE: "Asia/Dubai",
  AG: "America/Antigua",
  AL: "Europe/Tirane",
  AO: "Africa/Luanda",
  AR: `
    America/Argentina/Buenos_Aires America/Argentina/Cordoba America/Argentina/Salta
    America/Argentina/Jujuy America/Argentina/Tucuman America/Argentina/Catamarca
    America/Argentina/La_Rioja America/Argentina/San_Juan America/Argentina/Mendoza
    America/Argentina/San_Luis America/Argentina/Rio_Gallegos America/Argentina/Ushuaia
    America/Buenos_Aires America/Catamarca America/Cordoba America/Jujuy America/Mendoza`,
  AT: "Europe/Vienna",
  AU: `
    Australia/Lord_Howe Antarctica/Macquarie Australia/Hobart Australia/Melbourne Australia/Sydney
    Australia/Broken_Hill Australia/Brisbane Australia/Lindeman Australia/Adelaide
    Australia/Darwin Australia/Perth Australia/Eucla`,
  AZ: "Asia/Baku",
  BA: "Europe/Sarajevo",
  BB: "America/Barbados",
  BE: "Europe/Brussels",
  BF: "Africa/Ouagadougou",
  BG: "Europe/Sofia",
  BH: "Asia/Bahrain",
  BM: "Atlantic/Bermuda",
  BO: "America/La_Paz",
  BR: `
    America/Noronha America/Belem America/Fortaleza America/Recife America/Araguaina
    America/Maceio America/Bahia America/Sao_Paulo America/Campo_Grande America/Cuiaba
    America/Santarem America/Porto_Velho America/Boa_Vista America/Manaus America/Eirunepe
    America/Rio_Branco`,
  BS: "America/Nassau",
  BY: "Europe/Minsk",
  BZ: "America/Belize",
  CA: `
    America/St_Johns America/Halifax America/Glace_Bay America/Moncton America/Goose_Bay
    America/Blanc-Sablon America/Toronto America/Iqaluit America/Atikokan America/Winnipeg
    America/Resolute America/Rankin_Inlet America/Regina America/Swift_Current America/Edmonton
    America/Cambridge_Bay America/Inuvik America/Vancouver America/Creston America/Dawson_Creek
    America/Fort_Nelson America/Whitehorse America/Dawson America/Coral_Harbour`,
  CD: "Africa/Kinshasa Africa/Lubumbashi",
  CH: "Europe/Zurich",
  CI: "Africa/Abidjan",
  CL: "America/Santiago America/Coyhaique America/Punta_Arenas Pacific/Easter",
  CM: "Africa/Douala",
  CO: "America/Bogota",
  CR: "America/Costa_Rica",
  CU: "America/Havana",
  CV: "Atlantic/Cape_Verde",
  CY: "Asia/Nicosia Asia/Famagusta",
  CZ: "Europe/Prague",
  DE: "Europe/Berlin Europe/Busingen",
  DK: "Europe/Copenhagen",
  DO: "America/Santo_Domingo",
  DZ: "Africa/Algiers",
  EC: "America/Guayaquil Pacific/Galapagos",
  EE: "Europe/Tallinn",
  EG: "Africa/Cairo",
  ES: "Europe/Madrid Africa/Ceuta Atlantic/Canary",
  FI: "Europe/Helsinki",
  FJ: "Pacific/Fiji",
  FR: "Europe/Paris",
  GB: "Europe/London",
  GF: "America/Cayenne",
  GH: "Africa/Accra",
  GI: "Europe/Gibraltar",
  GP: "America/Guadeloupe",
  GQ: "Africa/Malabo",
  GR: "Europe/Athens",
  GT: "America/Guatemala",
  GY: "America/Guyana",
  HK: "Asia/Hong_Kong",
  HN: "America/Tegucigalpa",
  HR: "Europe/Zagreb",
  HU: "Europe/Budapest",
  ID: "Asia/Jakarta Asia/Pontianak Asia/Makassar Asia/Jayapura",
  IE: "Europe/Dublin",
  IL: "Asia/Jerusalem",
  IN: "Asia/Kolkata Asia/Calcutta",
  IQ: "Asia/Baghdad",
  IS: "Atlantic/Reykjavik",
  IT: "Europe/Rome",
  JM: "America/Jamaica",
  JO: "Asia/Amman",
  JP: "Asia/Tokyo",
  KE: "Africa/Nairobi",
  KR: "Asia/Seoul",
  KW: "Asia/Kuwait",
  LB: "Asia/Beirut",
  LC: "America/St_Lucia",
  LI: "Europe/Vaduz",
  LT: "Europe/Vilnius",
  LU: "Europe/Luxembourg",
  LV: "Europe/Riga",
  LY: "Africa/Tripoli",
  MA: "Africa/Casablanca",
  MC: "Europe/Monaco",
  MD: "Europe/Chisinau",
  ME: "Europe/Podgorica",
  MG: "Indian/Antananarivo",
  MK: "Europe/Skopje",
  ML: "Africa/Bamako",
  MT: "Europe/Malta",
  MU: "Indian/Mauritius",
  MW: "Africa/Blantyre",
  MX: `
    America/Mexico_City America/Cancun America/Merida America/Monterrey America/Matamoros
    America/Chihuahua America/Ciudad_Juarez America/Ojinaga America/Mazatlan
    America/Bahia_Banderas America/Hermosillo America/Tijuana`,
  MY: "Asia/Kuala_Lumpur Asia/Kuching",
  MZ: "Africa/Maputo",
  NE: "Africa/Niamey",
  NG: "Africa/Lagos",
  NI: "America/Managua",
  NL: "Europe/Amsterdam",
  NO: "Europe/Oslo",
  NZ: "Pacific/Auckland Pacific/Chatham",
  OM: "Asia/Muscat",
  PA: "America/Panama",
  PE: "America/Lima",
  PF: "Pacific/Tahiti Pacific/Marquesas Pacific/Gambier",
  PG: "Pacific/Port_Moresby Pacific/Bougainville",
  PH: "Asia/Manila",
  PK: "Asia/Karachi",
  PL: "Europe/Warsaw",
  PS: "Asia/Gaza Asia/Hebron",
  PT: "Europe/Lisbon Atlantic/Madeira Atlantic/Azores",
  PY: "America/Asuncion",
  QA: "Asia/Qatar",
  RO: "Europe/Bucharest",
  RS: "Europe/Belgrade",
  RU: `
    Europe/Kaliningrad Europe/Moscow Europe/Kirov Europe/Volgograd Europe/Astrakhan Europe/Saratov
    Europe/Ulyanovsk Europe/Samara Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul
    Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk
    Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk
    Asia/Kamchatka Asia/Anadyr`,
  SA: "Asia/Riyadh",
  SC: "Indian/Mahe",
  SE: "Europe/Stockholm",
  SG: "Asia/Singapore",
  SI: "Europe/Ljubljana",
  SK: "Europe/Bratislava",
  SM: "Europe/San_Marino",
  SN: "Africa/Dakar",
  SV: "America/El_Salvador",
  TC: "America/Grand_Turk",
  TD: "Africa/Ndjamena",
  TH: "Asia/Bangkok",
  TN: "Africa/Tunis",
  TR: "Europe/Istanbul",
  TT: "America/Port_of_Spain",
  TW: "Asia/Taipei",
  TZ: "Africa/Dar_es_Salaam",
  UA: "Europe/Simferopol Europe/Kyiv Europe/Kiev",
  UG: "Africa/Kampala",
  US: `
    America/New_York America/Detroit America/Kentucky/Louisville America/Kentucky/Monticello
    America/Indiana/Indianapolis America/Indiana/Vincennes America/Indiana/Winamac
    America/Indiana/Marengo America/Indiana/Petersburg America/Indiana/Vevay America/Chicago
    America/Indiana/Tell_City America/Indiana/Knox America/Menominee America/North_Dakota/Center
    America/North_Dakota/New_Salem America/North_Dakota/Beulah America/Denver America/Boise
    America/Phoenix America/Los_Angeles America/Anchorage America/Juneau America/Sitka
    America/Metlakatla America/Yakutat America/Nome America/Adak Pacific/Honolulu
    America/Indianapolis America/Louisville`,
  UY: "America/Montevideo",
  VA: "Europe/Vatican",
  VE: "America/Caracas",
  XK: "Europe/Belgrade",
  YE: "Asia/Aden",
  ZA: "Africa/Johannesburg",
  ZM: "Africa/Lusaka",
  ZW: "Africa/Harare",
};

const countriesByZone = new Map<string, string[]>();
for (const [country, zones] of Object.entries(TIME_ZONES)) {
  for (const zone of zones.trim().split(/\s+/)) {
    countriesByZone.set(zone, [...countriesIn(zone), country]);
  }
}

/** The countries that have a time zone, such as KE for "Africa/Nairobi". Empty if it isn't known. */
export function countriesIn(timeZone: string): string[] {
  return countriesByZone.get(timeZone) ?? [];
}
