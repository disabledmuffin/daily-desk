// Airport code → city, so a trip can be named "Portland" rather than "PDX".
// Covers the busiest US airports and common international ones; others show the code.
export const AIRPORT_CITY: Record<string, string> = {
  ATL: "Atlanta", AUS: "Austin", BDL: "Hartford", BNA: "Nashville", BOI: "Boise", BOS: "Boston", BUF: "Buffalo", BUR: "Burbank", BWI: "Baltimore",
  CHS: "Charleston", CLE: "Cleveland", CLT: "Charlotte", CMH: "Columbus", COS: "Colorado Springs", CVG: "Cincinnati", DAL: "Dallas", DCA: "Washington",
  DEN: "Denver", DFW: "Dallas", DSM: "Des Moines", DTW: "Detroit", EGE: "Vail", ELP: "El Paso", EWR: "Newark", FLL: "Fort Lauderdale", GJT: "Grand Junction",
  GEG: "Spokane", GRR: "Grand Rapids", GSP: "Greenville", HDN: "Steamboat Springs", HNL: "Honolulu", HOU: "Houston", IAD: "Washington", IAH: "Houston",
  IND: "Indianapolis", JAC: "Jackson Hole", JAX: "Jacksonville", JFK: "New York", KOA: "Kona", LAS: "Las Vegas", LAX: "Los Angeles", LGA: "New York",
  LGB: "Long Beach", LIH: "Kauai", MCI: "Kansas City", MCO: "Orlando", MDW: "Chicago", MEM: "Memphis", MIA: "Miami", MKE: "Milwaukee", MSN: "Madison",
  MSP: "Minneapolis", MSY: "New Orleans", MTJ: "Montrose", OAK: "Oakland", OGG: "Maui", OKC: "Oklahoma City", OMA: "Omaha", ONT: "Ontario", ORD: "Chicago",
  ORF: "Norfolk", PBI: "West Palm Beach", PDX: "Portland", PHL: "Philadelphia", PHX: "Phoenix", PIT: "Pittsburgh", PSP: "Palm Springs", PVD: "Providence",
  RDU: "Raleigh", RIC: "Richmond", RNO: "Reno", RSW: "Fort Myers", SAN: "San Diego", SAT: "San Antonio", SAV: "Savannah", SDF: "Louisville", SEA: "Seattle",
  SFO: "San Francisco", SJC: "San Jose", SJU: "San Juan", SLC: "Salt Lake City", SMF: "Sacramento", SNA: "Orange County", STL: "St. Louis", TPA: "Tampa",
  TUL: "Tulsa", TUS: "Tucson", ABQ: "Albuquerque", ANC: "Anchorage", BZN: "Bozeman", FCA: "Kalispell", MSO: "Missoula", SBA: "Santa Barbara",
  YYC: "Calgary", YVR: "Vancouver", YYZ: "Toronto", YUL: "Montreal", MEX: "Mexico City", CUN: "Cancún", SJD: "Los Cabos", PVR: "Puerto Vallarta",
  LHR: "London", LGW: "London", CDG: "Paris", AMS: "Amsterdam", FRA: "Frankfurt", MUC: "Munich", DUB: "Dublin", FCO: "Rome", MAD: "Madrid", BCN: "Barcelona",
  LIS: "Lisbon", ZRH: "Zurich", KEF: "Reykjavík", NRT: "Tokyo", HND: "Tokyo", ICN: "Seoul", SYD: "Sydney", AUA: "Aruba", NAS: "Nassau", MBJ: "Montego Bay",
};

export const cityFor = (code: string) => AIRPORT_CITY[code.toUpperCase()] ?? code;
