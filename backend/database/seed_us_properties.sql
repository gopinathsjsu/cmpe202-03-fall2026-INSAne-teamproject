-- =====================================================
-- INSANE STAYS - US MOCK LISTINGS SEED
-- 36 mock vacation rentals across 22 US states.
-- Listings, descriptions, and prices are fictional mock data.
-- Addresses are neighborhood-level only (no real street addresses).
-- Photos: Unsplash (https://unsplash.com/license), free to use.
--
-- Requires an existing host account: testhost@example.com
-- Safe to re-run: skips titles that already exist for that host.
-- =====================================================

BEGIN;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM users
        WHERE email = 'testhost@example.com' AND role = 'host'
    ) THEN
        RAISE EXCEPTION 'Host account testhost@example.com missing or not a host';
    END IF;
END $$;

WITH demo_host AS (
    SELECT id FROM users
    WHERE email = 'testhost@example.com' AND role = 'host'
),
seed (
    title, description, city, state, zip_code, address,
    price_per_night, max_guests, bedrooms, amenities,
    photo, latitude, longitude
) AS (
    VALUES
    ('Modern Glass House near South Congress',
     'Architect-designed home with floor-to-ceiling windows, a shaded lawn under a heritage oak, and an open kitchen. Walk to South Congress food trucks and live music.',
     'Austin', 'Texas', '78704', 'Bouldin Creek, Austin, TX 78704',
     285.00, 6, 3, '["WiFi", "Kitchen", "Free parking", "Backyard", "Air conditioning", "Workspace"]',
     '1600585154340-be6161a56a0c', 30.2460, -97.7680),

    ('Lantern-Lit Craftsman in Hawthorne',
     'Classic Portland craftsman with vaulted ceilings, a wood stove, and a garden patio. Steps from the cafes and vintage shops of Hawthorne Boulevard.',
     'Portland', 'Oregon', '97214', 'Hawthorne District, Portland, OR 97214',
     215.00, 6, 3, '["WiFi", "Kitchen", "Fireplace", "Garden", "Washer and dryer", "Street parking"]',
     '1568605114967-8130f3a36994', 45.5140, -122.6430),

    ('Cape Cod Shingle House with Wraparound Porch',
     'Bright shingle-style home with a wraparound porch, rocking chairs, and a big green lawn. Short drive to Chatham Lighthouse Beach and the harbor fish pier.',
     'Chatham', 'Massachusetts', '02633', 'Old Village, Chatham, MA 02633',
     410.00, 10, 5, '["WiFi", "Kitchen", "Porch", "Beach gear", "Outdoor shower", "Free parking"]',
     '1570129477492-45c003edd2be', 41.6820, -69.9600),

    ('La Jolla Poolside Bungalow',
     'Whitewashed single-level bungalow with a private plunge pool and sliding glass walls. Ten minutes to La Jolla Cove sea lions and Windansea Beach.',
     'La Jolla', 'California', '92037', 'Bird Rock, La Jolla, CA 92037',
     465.00, 4, 2, '["Pool", "WiFi", "Kitchen", "Air conditioning", "Free parking", "Patio"]',
     '1512917774080-9991f1c4c750', 32.8400, -117.2740),

    ('Key West Conch House with Private Pool',
     'Two-story island home with double verandas, tropical gardens, and a heated pool. Bike to Duval Street, Mallory Square sunsets, and the Southernmost Point.',
     'Key West', 'Florida', '33040', 'Old Town, Key West, FL 33040',
     520.00, 8, 4, '["Pool", "WiFi", "Kitchen", "Bicycles", "Balcony", "Air conditioning"]',
     '1564013799919-ab600027ffc6', 24.5550, -81.7800),

    ('Malibu Infinity Pool Villa',
     'Contemporary hillside villa with an infinity-edge pool, walls of glass, and sweeping Pacific views. Minutes from Zuma Beach and Point Dume.',
     'Malibu', 'California', '90265', 'Point Dume, Malibu, CA 90265',
     1150.00, 8, 4, '["Infinity pool", "Ocean view", "WiFi", "Chef kitchen", "Hot tub", "Free parking"]',
     '1580587771525-78b9dba3b914', 34.0360, -118.6900),

    ('Miami Beach Modern Pool Retreat',
     'Sleek white modern home with a lap pool, outdoor lounge, and indoor-outdoor living. A short walk to the Art Deco District and Lummus Park beach.',
     'Miami Beach', 'Florida', '33139', 'South Beach, Miami Beach, FL 33139',
     780.00, 8, 4, '["Pool", "WiFi", "Kitchen", "Air conditioning", "Outdoor dining", "Gym"]',
     '1613490493576-7fde63acd811', 25.7820, -80.1340),

    ('Sunny Williamsburg Plant-Filled Apartment',
     'Light-filled one-bedroom with mid-century furniture, a reading nook, and dozens of houseplants. Two blocks from the L train and Bedford Avenue.',
     'Brooklyn', 'New York', '11211', 'Williamsburg, Brooklyn, NY 11211',
     175.00, 2, 1, '["WiFi", "Kitchen", "Workspace", "Heating", "Coffee maker"]',
     '1502672260266-1c1ef2d93688', 40.7140, -73.9560),

    ('Smoky Mountains Log Cabin in the Pines',
     'Secluded hand-hewn log cabin surrounded by tall pines, with a stone chimney and a covered porch. Fifteen minutes to Great Smoky Mountains National Park.',
     'Gatlinburg', 'Tennessee', '37738', 'Gatlinburg, TN 37738',
     165.00, 4, 2, '["Fireplace", "Hot tub", "WiFi", "Kitchen", "Porch", "Free parking"]',
     '1449158743715-0a90ebb6d2d8', 35.7140, -83.5100),

    ('Lakefront Alpine Chalet at Lake Tahoe',
     'Snow-dusted timber chalet right on the water with a wall of windows and a stone fireplace. Close to Heavenly ski resort in winter and kayaking in summer.',
     'South Lake Tahoe', 'California', '96150', 'Al Tahoe, South Lake Tahoe, CA 96150',
     495.00, 8, 4, '["Lake view", "Fireplace", "Hot tub", "WiFi", "Ski storage", "Kitchen"]',
     '1510798831971-661eb04b3739', 38.9330, -119.9840),

    ('Scottsdale Desert Modern with Pool',
     'Single-story desert modern home with a sparkling pool, retractable glass walls, and an outdoor kitchen. Near Old Town Scottsdale dining and golf.',
     'Scottsdale', 'Arizona', '85251', 'Old Town, Scottsdale, AZ 85251',
     390.00, 8, 3, '["Pool", "Outdoor kitchen", "WiFi", "Air conditioning", "Free parking", "Fire pit"]',
     '1582268611958-ebfd161ef9cf', 33.4940, -111.9260),

    ('Fremont Modern Cedar House',
     'Award-style modern home clad in cedar and steel, with an open living area and rooftop views of Lake Union. Walk to the Fremont Troll and Sunday market.',
     'Seattle', 'Washington', '98103', 'Fremont, Seattle, WA 98103',
     265.00, 6, 3, '["WiFi", "Kitchen", "Rooftop deck", "Workspace", "Washer and dryer", "EV charger"]',
     '1600566753190-17f0baa2a6c3', 47.6610, -122.3420),

    ('Little Red Cottage near Acadia',
     'Tiny red farmhouse cottage on an open meadow with wildflowers and ocean breezes. Ten minutes to Acadia National Park and downtown Bar Harbor.',
     'Bar Harbor', 'Maine', '04609', 'Bar Harbor, ME 04609',
     145.00, 2, 1, '["WiFi", "Kitchenette", "Heating", "Free parking", "Meadow views"]',
     '1518780664697-55e3ad937233', 44.3880, -68.2040),

    ('Big Sky Sunset Cabin',
     'Cozy mountain cabin with a metal roof and pine forest views that glow at sunset. Easy drive to Bridger Bowl, Hyalite Canyon, and downtown Bozeman.',
     'Bozeman', 'Montana', '59715', 'Bozeman, MT 59715',
     195.00, 4, 2, '["Mountain view", "Wood stove", "WiFi", "Kitchen", "Free parking", "Pet friendly"]',
     '1542718610-a1d656d1884c', 45.6770, -111.0430),

    ('Blue Ridge Forest Log Cabin',
     'Rustic log cabin tucked into a mossy forest with a wraparound deck. Close to the Blue Ridge Parkway, River Arts District, and Asheville breweries.',
     'Asheville', 'North Carolina', '28801', 'Asheville, NC 28801',
     185.00, 6, 3, '["Hot tub", "Fireplace", "WiFi", "Kitchen", "Deck", "Hiking trails"]',
     '1587061949409-02df41d5e562', 35.5950, -82.5510),

    ('Adirondack Stone Manor on the Pond',
     'Historic stone manor house reflected in its own private pond, with wooded hills all around. Minutes from Mirror Lake and the Olympic Center.',
     'Lake Placid', 'New York', '12946', 'Lake Placid, NY 12946',
     560.00, 12, 6, '["Lake view", "Fireplace", "WiFi", "Kitchen", "Canoe", "Free parking"]',
     '1464146072230-91cabc968266', 44.2800, -73.9800),

    ('Haight-Ashbury Modern Townhouse',
     'Freshly renovated townhouse with warm lighting, a private garage, and a sunny back deck. Walk to Golden Gate Park and Haight Street shops.',
     'San Francisco', 'California', '94117', 'Haight-Ashbury, San Francisco, CA 94117',
     340.00, 4, 2, '["WiFi", "Kitchen", "Garage parking", "Deck", "Workspace", "Washer and dryer"]',
     '1494526585095-c41746248156', 37.7700, -122.4440),

    ('Teton View Timber Lodge',
     'Spacious timber lodge on rolling meadows with a huge deck and views toward the Tetons. Twenty minutes to Grand Teton National Park and the Jackson Town Square.',
     'Jackson', 'Wyoming', '83001', 'Jackson, WY 83001',
     640.00, 12, 5, '["Mountain view", "Hot tub", "Fireplace", "WiFi", "Game room", "Free parking"]',
     '1558036117-15d82a90b9b1', 43.4800, -110.7620),

    ('Palm Springs Courtyard Pool Hideaway',
     'Whitewashed desert retreat built around a palm-lined courtyard pool with cabanas and string lights. Near Palm Canyon Drive and the aerial tramway.',
     'Palm Springs', 'California', '92262', 'Movie Colony, Palm Springs, CA 92262',
     375.00, 6, 3, '["Pool", "Hot tub", "WiFi", "Air conditioning", "Outdoor dining", "Free parking"]',
     '1551882547-ff40c63fe5fa', 33.8300, -116.5450),

    ('Henderson Resort-Style Home with Spa',
     'Mediterranean-style home with a pool, attached spa, fire bowls, and Strip-view terraces. Twenty minutes to the Las Vegas Strip, ten to Lake Las Vegas.',
     'Henderson', 'Nevada', '89052', 'Henderson, NV 89052',
     420.00, 10, 5, '["Pool", "Hot tub", "Fire pit", "WiFi", "Air conditioning", "Game room"]',
     '1599809275671-b5942cabc7a2', 36.0000, -115.1100),

    ('Lake Michigan Red Roof Cottage',
     'Charming white cottage with a red metal roof, flower boxes, and a sunroom. Close to Grand Traverse Bay beaches, cherry orchards, and wineries.',
     'Traverse City', 'Michigan', '49684', 'Traverse City, MI 49684',
     190.00, 6, 3, '["WiFi", "Kitchen", "Sunroom", "Beach gear", "Free parking", "Grill"]',
     '1576941089067-2de3c901e126', 44.7630, -85.6200),

    ('Virginia-Highland Brick Family Home',
     'Traditional brick home on a leafy street with a big yard, playroom, and updated kitchen. Walk to Piedmont Park and the BeltLine Eastside Trail.',
     'Atlanta', 'Georgia', '30306', 'Virginia-Highland, Atlanta, GA 30306',
     225.00, 8, 4, '["WiFi", "Kitchen", "Backyard", "Free parking", "Washer and dryer", "Crib"]',
     '1598228723793-52759bba239c', 33.7810, -84.3530),

    ('Santa Barbara Spanish Revival with Pool',
     'Spanish Revival estate with arched loggias, terracotta tile, and a lantern-lit pool. Minutes to State Street, the Funk Zone, and East Beach.',
     'Santa Barbara', 'California', '93101', 'Santa Barbara, CA 93101',
     690.00, 8, 4, '["Pool", "WiFi", "Kitchen", "Fireplace", "Outdoor dining", "Free parking"]',
     '1416331108676-a22ccb276e35', 34.4200, -119.6980),

    ('Back Bay Historic Brick Townhouse',
     'Restored brick townhouse with original fireplaces and modern finishes. Walk to Newbury Street, the Public Garden, and Fenway Park.',
     'Boston', 'Massachusetts', '02116', 'Back Bay, Boston, MA 02116',
     395.00, 6, 3, '["WiFi", "Kitchen", "Fireplace", "Workspace", "Washer and dryer", "Heating"]',
     '1430285561322-7808604715df', 42.3500, -71.0760),

    ('Wicker Park Sunlit Loft',
     'Open-plan loft with exposed trusses, skylights, and a wood-burning fireplace. Steps to the Blue Line, Milwaukee Avenue bars, and the 606 trail.',
     'Chicago', 'Illinois', '60622', 'Wicker Park, Chicago, IL 60622',
     205.00, 4, 2, '["WiFi", "Kitchen", "Fireplace", "Workspace", "Heating", "Air conditioning"]',
     '1501183638710-841dd1904471', 41.9030, -87.6770),

    ('Park City Glass Ski House',
     'Striking two-story glass home that glows in the snow, with a ski room and hot tub. Shuttle to Park City Mountain and Main Street.',
     'Park City', 'Utah', '84060', 'Park City, UT 84060',
     720.00, 10, 4, '["Ski storage", "Hot tub", "Fireplace", "WiFi", "Mountain view", "Garage parking"]',
     '1513584684374-8bab748fbf90', 40.6460, -111.4980),

    ('Cape May Picket Fence Beach Cottage',
     'Classic white beach cottage with blue shutters and a picket fence in the historic district. Two blocks to the beach and the Washington Street Mall.',
     'Cape May', 'New Jersey', '08204', 'Historic District, Cape May, NJ 08204',
     260.00, 6, 3, '["Beach gear", "WiFi", "Kitchen", "Outdoor shower", "Bicycles", "Porch"]',
     '1510627489930-0c1b0bfb6785', 38.9350, -74.9060),

    ('Gulf Shores Beachfront House',
     'Raised beach house right on the white sand with a screened porch and Gulf views from every room. Walk to the Hangout and Gulf State Park.',
     'Gulf Shores', 'Alabama', '36542', 'Gulf Shores, AL 36542',
     335.00, 10, 4, '["Beachfront", "WiFi", "Kitchen", "Beach gear", "Balcony", "Free parking"]',
     '1517541866997-ea18e32ea9e9', 30.2460, -87.7010),

    ('Joshua Tree Desert Modern with Sunset Pool',
     'Mid-century desert modern home with a cowboy-style plunge pool and big sunset views. Ten minutes to the west entrance of Joshua Tree National Park.',
     'Joshua Tree', 'California', '92252', 'Joshua Tree, CA 92252',
     310.00, 4, 2, '["Pool", "Hot tub", "Stargazing", "WiFi", "Fire pit", "Free parking"]',
     '1544984243-ec57ea16fe25', 34.1350, -116.3130),

    ('Charleston Lowcountry Craftsman',
     'Gray craftsman with a deep front porch, palmettos in the yard, and a screened back deck. Bike to King Street, the Battery, and Waterfront Park.',
     'Charleston', 'South Carolina', '29401', 'Charleston, SC 29401',
     295.00, 6, 3, '["WiFi", "Kitchen", "Porch", "Bicycles", "Free parking", "Air conditioning"]',
     '1583608205776-bfd35f0d9f83', 32.7770, -79.9310),

    ('Kailua White Villa with Pool',
     'Bright modern villa with a pool deck, lanai, and lush tropical landscaping. A short walk to Kailua Beach and Lanikai paddleboarding.',
     'Kailua', 'Hawaii', '96734', 'Kailua, HI 96734',
     850.00, 8, 4, '["Pool", "Lanai", "WiFi", "Kitchen", "Beach gear", "Air conditioning"]',
     '1613977257363-707ba9348227', 21.4020, -157.7400),

    ('Stowe Fall Foliage Farmhouse',
     'Classic New England farmhouse with a covered front porch, maple trees, and a cozy wood stove. Close to Stowe Mountain Resort and the Stowe Recreation Path.',
     'Stowe', 'Vermont', '05672', 'Stowe, VT 05672',
     240.00, 6, 3, '["Wood stove", "WiFi", "Kitchen", "Porch", "Ski storage", "Free parking"]',
     '1572120360610-d971b9d7767c', 44.4650, -72.6850),

    ('Mount Rainier Forest Glamping Dome',
     'Elevated geodesic dome among towering evergreens with a skylight for stargazing. Five minutes to the Nisqually entrance of Mount Rainier National Park.',
     'Ashford', 'Washington', '98304', 'Ashford, WA 98304',
     155.00, 2, 1, '["Skylight", "Heating", "Forest view", "Free parking", "Fire pit"]',
     '1521401830884-6c03c1c87ebb', 46.7590, -121.9930),

    ('Warehouse District Industrial Loft',
     'Converted warehouse loft with brick walls, iron beams, and a chef kitchen. Walk to the French Quarter, Magazine Street, and the WWII Museum.',
     'New Orleans', 'Louisiana', '70130', 'Warehouse District, New Orleans, LA 70130',
     230.00, 4, 2, '["WiFi", "Chef kitchen", "Workspace", "Air conditioning", "Gym", "Elevator"]',
     '1505873242700-f289a29e1e0f', 29.9430, -90.0700),

    ('RiNo Indoor-Outdoor Modern Home',
     'Contemporary home with a sliding glass wall, linear fireplace, and patio for summer evenings. Walk to RiNo murals, breweries, and Coors Field.',
     'Denver', 'Colorado', '80205', 'RiNo, Denver, CO 80205',
     245.00, 6, 3, '["WiFi", "Kitchen", "Fireplace", "Patio", "Workspace", "Free parking"]',
     '1600607687939-ce8a6c25118c', 39.7590, -104.9800),

    ('Nashville Stone Family Home near Downtown',
     'Roomy stone-and-brick home with a two-car garage, game room, and fenced yard. Fifteen minutes to Broadway honky-tonks and the Ryman.',
     'Nashville', 'Tennessee', '37203', 'Nashville, TN 37203',
     275.00, 10, 4, '["WiFi", "Kitchen", "Game room", "Garage parking", "Backyard", "Washer and dryer"]',
     '1605276374104-dee2a0ed3cd6', 36.1500, -86.7900)
)
INSERT INTO properties (
    host_id, title, description, city, state, zip_code, address,
    price_per_night, max_guests, bedrooms, amenities, image_url, status,
    contact_info, available_from, available_to,
    check_in_time, check_out_time, latitude, longitude
)
SELECT
    h.id, s.title, s.description, s.city, s.state, s.zip_code, s.address,
    s.price_per_night::numeric, s.max_guests, s.bedrooms, s.amenities::jsonb,
    'https://images.unsplash.com/photo-' || s.photo || '?w=1200&q=80&auto=format&fit=crop',
    'approved',
    'Message the host through Insane Stays',
    DATE '2026-12-01', DATE '2027-12-31',
    TIME '15:00', TIME '11:00',
    s.latitude, s.longitude
FROM seed s
CROSS JOIN demo_host h
WHERE NOT EXISTS (
    SELECT 1 FROM properties p
    WHERE p.host_id = h.id AND p.title = s.title
);

COMMIT;
