import { test, describe } from "node:test";
import assert from "node:assert/strict";

import {
  emptyListingForm,
  listingToForm,
  formToPayload,
  validateListingForm,
} from "../src/utils/adminListingForm.js";

const row = {
  id: "12",
  host_id: "2",
  title: "Lake House",
  description: "On the water",
  address: "Al Tahoe",
  city: "South Lake Tahoe",
  state: "California",
  zip_code: "96150",
  price_per_night: "495.00",
  max_guests: 8,
  bedrooms: 4,
  amenities: ["WiFi", "Hot tub"],
  image_url: "https://example.com/a.jpg",
  contact_info: null,
  available_from: "2026-12-01T00:00:00.000Z",
  available_to: "2027-12-31T00:00:00.000Z",
  check_in_time: "15:00:00",
  check_out_time: "11:00:00",
  status: "approved",
};

const completeForm = () => ({
  ...emptyListingForm(),
  hostId: "2",
  title: "Lake House",
  city: "Tahoe",
  state: "California",
  zipCode: "96150",
  price: "250",
  guests: "4",
  bedrooms: "2",
  availableFrom: "2027-01-01",
  availableTo: "2027-06-01",
});

describe("listingToForm", () => {
  test("maps API fields to form fields", () => {
    const form = listingToForm(row);

    assert.equal(form.hostId, "2");
    assert.equal(form.zipCode, "96150");
    assert.equal(form.price, "495.00");
    assert.equal(form.guests, 8);
    assert.equal(form.amenities, "WiFi, Hot tub");
    assert.equal(form.image, "https://example.com/a.jpg");
    assert.equal(form.availableFrom, "2026-12-01");
    assert.equal(form.availableTo, "2027-12-31");
    assert.equal(form.checkInTime, "15:00");
  });

  test("handles listings without schedule or amenities", () => {
    const form = listingToForm({ ...row, amenities: null, available_from: null, available_to: null, check_in_time: null });

    assert.equal(form.amenities, "");
    assert.equal(form.availableFrom, "");
    assert.equal(form.checkInTime, "");
  });
});

describe("formToPayload", () => {
  test("builds a create body with host, numbers, and amenities list", () => {
    const payload = formToPayload(
      { ...completeForm(), amenities: "WiFi, , Pool ,", description: "  " },
      { creating: true }
    );

    assert.equal(payload.hostId, "2");
    assert.equal(payload.price, 250);
    assert.equal(payload.guests, 4);
    assert.deepEqual(payload.amenities, ["WiFi", "Pool"]);
    assert.equal(payload.description, null);
    assert.equal(payload.availableFrom, "2027-01-01");
  });

  test("update without dates leaves the schedule out", () => {
    const payload = formToPayload({ ...completeForm(), availableFrom: "", availableTo: "" });

    assert.equal("availableFrom" in payload, false);
    assert.equal("checkInTime" in payload, false);
    assert.equal("hostId" in payload, false);
  });

  test("update with dates sends the whole schedule", () => {
    const payload = formToPayload(completeForm());

    assert.equal(payload.availableTo, "2027-06-01");
    assert.equal(payload.checkOutTime, "11:00");
  });
});

describe("validateListingForm", () => {
  test("accepts a complete form", () => {
    assert.equal(validateListingForm(completeForm(), { creating: true }), "");
  });

  test("requires a host when creating", () => {
    assert.match(
      validateListingForm({ ...completeForm(), hostId: "" }, { creating: true }),
      /host/
    );
  });

  test("rejects bad ZIP, price, guests, and bedrooms", () => {
    assert.match(validateListingForm({ ...completeForm(), zipCode: "123" }), /ZIP/);
    assert.match(validateListingForm({ ...completeForm(), price: "-1" }), /price/);
    assert.match(validateListingForm({ ...completeForm(), guests: "0" }), /Guests/);
    assert.match(validateListingForm({ ...completeForm(), bedrooms: "1.5" }), /Bedrooms/);
  });

  test("requires dates when creating and orders them", () => {
    assert.match(
      validateListingForm({ ...completeForm(), availableTo: "" }, { creating: true }),
      /both/
    );
    assert.match(
      validateListingForm({ ...completeForm(), availableTo: "2026-12-31" }),
      /after/
    );
  });

  test("edit without dates is allowed", () => {
    assert.equal(
      validateListingForm({ ...completeForm(), availableFrom: "", availableTo: "" }),
      ""
    );
  });
});

describe("listings outside the US", () => {
  test("a Japanese listing needs no state or ZIP", () => {
    const form = { ...completeForm(), city: "Kyoto", state: "", zipCode: "", country: "JP" };

    assert.equal(validateListingForm(form), "");

    const payload = formToPayload(form);
    assert.equal(payload.country, "JP");
    assert.equal(payload.state, null);
  });

  test("older rows without a country load as US", () => {
    assert.equal(listingToForm(row).country, "US");
    assert.equal(listingToForm({ ...row, country: "FR" }).country, "FR");
  });
});
