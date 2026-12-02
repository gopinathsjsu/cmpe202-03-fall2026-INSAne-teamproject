// ==========================================
// DEMO LISTING DATA
// US vacation rentals for the demo database.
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

const DEMO_LISTINGS = LISTINGS.map((listing) => ({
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

  if (!/^[A-Z]{2}$/.test(listing?.state || "")) {
    problems.push(`${label}: state must be a 2-letter code`);
  }

  if (!/^https:\/\/\S+$/.test(listing?.imageUrl || "")) {
    problems.push(`${label}: imageUrl must be an https link`);
  }

  if (!/^\d{5}$/.test(listing?.zipCode || "")) {
    problems.push(`${label}: zipCode must be 5 digits`);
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
