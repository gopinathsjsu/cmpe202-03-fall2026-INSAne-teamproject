// ==========================================
// DEMO LISTING DATA
// Vacation rentals for the demo database: the US
// plus a dozen stays around the world.
// Addresses are public downtown locations, so the
// Google and OpenStreetMap geocoders can find them.
// ==========================================

const DEMO_HOST = {
  name: "Demo Host",
  email: "demo.host@insanestays.test",
  password: "DemoPass123!",
};

// Photos from Unsplash (free to use). Keyed by listing title.
const PHOTO_IDS = {
  "Downtown San Jose Loft": "1783990349147-906f62b882c1",
  "Union Square Studio": "1628592102751-ba83b0314276",
  "Santa Cruz Beach House": "1730005523015-422bd53dda0b",
  "Lake Merritt Bungalow": "1562925246-25f01be5471c",
  "Hollywood Hills Retreat": "1771749607057-17163af1f0f3",
  "Gaslamp Quarter Condo": "1738168246881-40f35f8aba0a",
  "South Congress Bungalow": "1759355787127-a9119f68204c",
  "Pike Place Apartment": "1682184805271-11671b7ecf4c",
  "Pearl District Loft": "1704428381312-0579346a779c",
  "Brooklyn Brownstone Room": "1638454795595-0a0abf68614d",
  "Miami Beach Penthouse": "1776363116182-51694a04a1d5",
  "French Quarter Courtyard Suite": "1603072845032-7b5bd641a82a",
  "Higashiyama Machiya": "1723698634159-849048be3cf3",
  "Le Marais Apartment": "1761593704149-a115ce05c575",
  "Oia Cave House": "1637256978569-33924dd9512d",
  "Ubud Jungle Villa": "1692736933760-8a8a9b8c1b6f",
  "Bo-Kaap Townhouse": "1626894169601-482d26b23f35",
  "Medina Riad": "1758621664490-d144666a1488",
  "Reykjavik Old Town Flat": "1608468716860-5566b7671ea3",
  "The Rocks Harbour Apartment": "1513343987712-5da15ea2a9bb",
  "Lakeside Queenstown Cabin": "1714142744624-4667e4e284ec",
  "San Blas Casita": "1771259859483-cb3c6f644eb2",
  "Roma Norte Loft": "1775264049145-4506ce3d17e6",
  "Alfama Terrace Flat": "1616862890964-fd20e9dd106d",
};

const photoUrl = (id) =>
  id
    ? `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1000&q=80`
    : undefined;

const LISTINGS = [
  {
    title: "Downtown San Jose Loft",
    description: "Bright loft a short walk from San Jose State University and the SAP Center.",
    address: "1 Washington Square",
    city: "San Jose",
    state: "CA",
    zipCode: "95192",
    price: 140,
    guests: 3,
    bedrooms: 1,
    amenities: ["WiFi", "Kitchen", "Workspace"],
  },
  {
    title: "Union Square Studio",
    description: "Compact studio steps from shopping, cable cars, and the Powell Street station.",
    address: "333 Post Street",
    city: "San Francisco",
    state: "CA",
    zipCode: "94108",
    price: 185,
    guests: 2,
    bedrooms: 1,
    amenities: ["WiFi", "Air conditioning"],
  },
  {
    title: "Santa Cruz Beach House",
    description: "Family beach house a few minutes from the boardwalk, with room for six.",
    address: "400 Beach Street",
    city: "Santa Cruz",
    state: "CA",
    zipCode: "95060",
    price: 260,
    guests: 6,
    bedrooms: 3,
    amenities: ["Ocean view", "Parking", "Kitchen", "Patio"],
  },
  {
    title: "Lake Merritt Bungalow",
    description: "Quiet bungalow near Lake Merritt, cafes, and the Oakland farmers market.",
    address: "1000 Oak Street",
    city: "Oakland",
    state: "CA",
    zipCode: "94607",
    price: 95,
    guests: 4,
    bedrooms: 2,
    amenities: ["WiFi", "Parking", "Washer"],
  },
  {
    title: "Hollywood Hills Retreat",
    description: "Modern home with city views, a pool, and easy access to Hollywood Boulevard.",
    address: "6801 Hollywood Boulevard",
    city: "Los Angeles",
    state: "CA",
    zipCode: "90028",
    price: 340,
    guests: 6,
    bedrooms: 3,
    amenities: ["Pool", "City view", "Parking", "Hot tub"],
  },
  {
    title: "Gaslamp Quarter Condo",
    description: "Walkable condo in the Gaslamp Quarter, close to Petco Park and the waterfront.",
    address: "401 K Street",
    city: "San Diego",
    state: "CA",
    zipCode: "92101",
    price: 175,
    guests: 4,
    bedrooms: 2,
    amenities: ["WiFi", "Kitchen", "Gym access"],
  },
  {
    title: "South Congress Bungalow",
    description: "Cozy bungalow on South Congress, near live music, food trucks, and Lady Bird Lake.",
    address: "1100 South Congress Avenue",
    city: "Austin",
    state: "TX",
    zipCode: "78704",
    price: 120,
    guests: 4,
    bedrooms: 2,
    amenities: ["WiFi", "Patio", "Kitchen"],
  },
  {
    title: "Pike Place Apartment",
    description: "Top-floor apartment a block from Pike Place Market and the Seattle waterfront.",
    address: "1501 Pike Place",
    city: "Seattle",
    state: "WA",
    zipCode: "98101",
    price: 210,
    guests: 3,
    bedrooms: 1,
    amenities: ["WiFi", "Water view", "Kitchen"],
  },
  {
    title: "Pearl District Loft",
    description: "Industrial-style loft in the Pearl District, near bookstores and the streetcar.",
    address: "1005 NW Glisan Street",
    city: "Portland",
    state: "OR",
    zipCode: "97209",
    price: 130,
    guests: 2,
    bedrooms: 1,
    amenities: ["WiFi", "Workspace", "Bike storage"],
  },
  {
    title: "Brooklyn Brownstone Room",
    description: "Private floor of a historic brownstone, close to Prospect Park and the subway.",
    address: "200 Flatbush Avenue",
    city: "Brooklyn",
    state: "NY",
    zipCode: "11217",
    price: 75,
    guests: 2,
    bedrooms: 1,
    amenities: ["WiFi", "Breakfast included"],
  },
  {
    title: "Miami Beach Penthouse",
    description: "Penthouse with a rooftop terrace, two blocks from the beach on Ocean Drive.",
    address: "1000 Ocean Drive",
    city: "Miami Beach",
    state: "FL",
    zipCode: "33139",
    price: 425,
    guests: 8,
    bedrooms: 4,
    amenities: ["Rooftop terrace", "Ocean view", "Pool", "Parking"],
  },
  {
    title: "French Quarter Courtyard Suite",
    description: "Historic suite with a private courtyard, steps from Bourbon Street and Jackson Square.",
    address: "700 Royal Street",
    city: "New Orleans",
    state: "LA",
    zipCode: "70116",
    price: 155,
    guests: 3,
    bedrooms: 1,
    amenities: ["Courtyard", "WiFi", "Air conditioning"],
  },
];

// Around the world. Prices are in US dollars like
// every other listing.
const WORLD_LISTINGS = [
  {
    title: "Higashiyama Machiya",
    description: "Restored wooden townhouse on the stone lanes below Kiyomizu-dera, with tatami rooms and a small garden.",
    address: "Ninenzaka, Higashiyama Ward",
    city: "Kyoto",
    state: "Kyoto",
    zipCode: "605-0826",
    country: "JP",
    price: 210,
    guests: 4,
    bedrooms: 2,
    amenities: ["WiFi", "Garden", "Kitchen"],
  },
  {
    title: "Le Marais Apartment",
    description: "Sunny apartment with tall windows next to the Place des Vosges, close to cafés, galleries and the Seine.",
    address: "Place des Vosges",
    city: "Paris",
    state: "Île-de-France",
    zipCode: "75004",
    country: "FR",
    price: 240,
    guests: 2,
    bedrooms: 1,
    amenities: ["WiFi", "Kitchen", "Workspace"],
  },
  {
    title: "Oia Cave House",
    description: "Whitewashed cave house carved into the caldera cliff, with a terrace facing the famous Oia sunset.",
    address: "Oia",
    city: "Oia",
    state: "South Aegean",
    zipCode: "84702",
    country: "GR",
    price: 320,
    guests: 2,
    bedrooms: 1,
    amenities: ["Sea view", "WiFi", "Air conditioning"],
  },
  {
    title: "Ubud Jungle Villa",
    description: "Private pool villa surrounded by rice terraces and jungle, a short walk from the Ubud Monkey Forest.",
    address: "Jalan Monkey Forest",
    city: "Ubud",
    state: "Bali",
    zipCode: "80571",
    country: "ID",
    price: 160,
    guests: 4,
    bedrooms: 2,
    amenities: ["Pool", "WiFi", "Air conditioning"],
  },
  {
    title: "Bo-Kaap Townhouse",
    description: "Colorful townhouse in the historic Bo-Kaap with views of Table Mountain and an easy walk to the city center.",
    address: "Wale Street, Bo-Kaap",
    city: "Cape Town",
    state: "Western Cape",
    zipCode: "8001",
    country: "ZA",
    price: 130,
    guests: 4,
    bedrooms: 2,
    amenities: ["WiFi", "Kitchen", "Mountain view"],
  },
  {
    title: "Medina Riad",
    description: "Traditional riad with a tiled courtyard and plunge pool, tucked away minutes from Jemaa el-Fnaa square.",
    address: "Jemaa el-Fnaa",
    city: "Marrakesh",
    state: "Marrakesh-Safi",
    zipCode: "40000",
    country: "MA",
    price: 150,
    guests: 6,
    bedrooms: 3,
    amenities: ["Pool", "Courtyard", "WiFi"],
  },
  {
    title: "Reykjavik Old Town Flat",
    description: "Cozy flat near Hallgrímskirkja, a good base for the Golden Circle and Northern Lights tours.",
    address: "Hallgrímstorg 1",
    city: "Reykjavík",
    zipCode: "101",
    country: "IS",
    price: 190,
    guests: 3,
    bedrooms: 1,
    amenities: ["WiFi", "Heating", "Kitchen"],
  },
  {
    title: "The Rocks Harbour Apartment",
    description: "Apartment in historic The Rocks with harbour views, between the Opera House and the Harbour Bridge.",
    address: "George Street, The Rocks",
    city: "Sydney",
    state: "NSW",
    zipCode: "2000",
    country: "AU",
    price: 260,
    guests: 4,
    bedrooms: 2,
    amenities: ["Harbour view", "WiFi", "Air conditioning"],
  },
  {
    title: "Lakeside Queenstown Cabin",
    description: "Timber cabin by Lake Wakatipu with mountain views, close to the gondola and ski fields.",
    address: "Marine Parade",
    city: "Queenstown",
    state: "Otago",
    zipCode: "9300",
    country: "NZ",
    price: 220,
    guests: 4,
    bedrooms: 2,
    amenities: ["Fireplace", "Lake view", "WiFi"],
  },
  {
    title: "San Blas Casita",
    description: "Small adobe house in the artists' quarter of San Blas, steps from the Plaza de Armas and Machu Picchu tours.",
    address: "Plazoleta San Blas",
    city: "Cusco",
    state: "Cusco",
    zipCode: "08003",
    country: "PE",
    price: 85,
    guests: 2,
    bedrooms: 1,
    amenities: ["WiFi", "Heating", "Kitchen"],
  },
  {
    title: "Roma Norte Loft",
    description: "Leafy loft on a quiet plaza in Roma Norte, surrounded by taquerías, coffee shops and galleries.",
    address: "Plaza Río de Janeiro, Roma Norte",
    city: "Mexico City",
    state: "CDMX",
    zipCode: "06700",
    country: "MX",
    price: 110,
    guests: 3,
    bedrooms: 1,
    amenities: ["WiFi", "Workspace", "Kitchen"],
  },
  {
    title: "Alfama Terrace Flat",
    description: "Tiled flat with a rooftop terrace over the Tagus river, in Lisbon's oldest neighborhood near the 28 tram.",
    address: "Largo das Portas do Sol",
    city: "Lisbon",
    state: "Lisboa",
    zipCode: "1100-411",
    country: "PT",
    price: 145,
    guests: 3,
    bedrooms: 1,
    amenities: ["Terrace", "River view", "WiFi"],
  },
];

const DEMO_LISTINGS = [...LISTINGS, ...WORLD_LISTINGS].map((listing) => ({
  ...listing,
  imageUrl: photoUrl(PHOTO_IDS[listing.title]),
}));

// Returns a list of problems with one listing.
// An empty list means the listing is fine.
function validateListing(listing) {
  const problems = [];
  const label = listing?.title || "(no title)";

  for (const field of ["title", "description", "address", "city"]) {
    if (typeof listing?.[field] !== "string" || !listing[field].trim()) {
      problems.push(`${label}: ${field} is required`);
    }
  }

  // The same address rules as the API: US listings
  // need a state code and a 5-digit ZIP; elsewhere
  // both are optional.
  const country = listing?.country ?? "US";
  const unitedStates = country === "US";

  if (!/^[A-Z]{2}$/.test(country)) {
    problems.push(`${label}: country must be a 2-letter code`);
  }

  if (unitedStates && !/^[A-Z]{2}$/.test(listing?.state || "")) {
    problems.push(`${label}: state must be a 2-letter code`);
  }

  if (!/^https:\/\/\S+$/.test(listing?.imageUrl || "")) {
    problems.push(`${label}: imageUrl must be an https link`);
  }

  if (unitedStates && !/^\d{5}$/.test(listing?.zipCode || "")) {
    problems.push(`${label}: zipCode must be 5 digits`);
  }

  if (
    !unitedStates &&
    listing?.zipCode &&
    !/^[A-Za-z0-9][A-Za-z0-9 -]{0,8}[A-Za-z0-9]$/.test(listing.zipCode)
  ) {
    problems.push(`${label}: postal code must be 2 to 10 letters, digits, spaces, or dashes`);
  }

  if (!Number.isFinite(listing?.price) || listing.price <= 0) {
    problems.push(`${label}: price must be a positive number`);
  }

  if (!Number.isInteger(listing?.guests) || listing.guests < 1) {
    problems.push(`${label}: guests must be at least 1`);
  }

  if (!Number.isInteger(listing?.bedrooms) || listing.bedrooms < 0) {
    problems.push(`${label}: bedrooms must be 0 or more`);
  }

  if (
    !Array.isArray(listing?.amenities) ||
    listing.amenities.length === 0 ||
    listing.amenities.some((item) => typeof item !== "string" || !item.trim())
  ) {
    problems.push(`${label}: amenities must be a non-empty list of text`);
  }

  return problems;
}

module.exports = { DEMO_HOST, DEMO_LISTINGS, validateListing };
