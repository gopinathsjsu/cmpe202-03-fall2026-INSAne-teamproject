// ==========================================
// FOOTER INFO PAGES
// Help, legal and company pages linked from the
// site footer. Text describes what this app
// actually does (no payments, which data is
// stored, which outside services are used).
// ==========================================

export const LAST_UPDATED = "December 7, 2026";

export const INFO_PAGES = [
  // ---------------- SUPPORT ----------------
  {
    slug: "help",
    group: "Support",
    title: "Help Center",
    intro:
      "Answers to the questions guests and hosts ask most. Can't find what you need? See the contact options at the bottom of this page.",
    sections: [
      {
        heading: "Booking a stay",
        list: [
          "Search by city, dates and number of guests on the home page.",
          "Open a listing to see photos, the nightly price, reviews and live availability.",
          "If your dates are taken, the listing suggests the nearest open dates. Click one to use it.",
          "Stays can be 1 to 14 nights. Check-in can be on the same day another guest checks out.",
          "Press Reserve. Your booking is confirmed right away and shows up under Trips.",
        ],
      },
      {
        heading: "Changing or cancelling",
        body: [
          "You can cancel a confirmed booking at any time from Trips. Dates can't be edited, so to change them, cancel and book again. See Cancellation options for details.",
        ],
      },
      {
        heading: "Your account",
        list: [
          "Update your name and appearance (light, dark or system) in Account settings.",
          "You stay signed in on this device until you log out or your session expires.",
          "Guest and host accounts are separate. To list a property, create a host account.",
        ],
      },
      {
        heading: "Hosting",
        body: [
          "Hosts add a listing with photos, a price, guest limit and the dates it can be booked. Our admin team reviews each new listing before it appears in search. See Host resources for a step-by-step guide.",
        ],
      },
      {
        id: "contact",
        heading: "Contact us",
        list: [
          "Guests: message your host from the listing page or from Messages for anything about a stay.",
          "Hosts: use Contact admin (the support inbox) to reach our admin team.",
          "Anything else, including privacy requests: email support@insanestays.example.",
        ],
      },
    ],
  },
  {
    slug: "safety",
    group: "Support",
    title: "Safety & trust",
    intro: "How we keep listings, reviews and accounts trustworthy.",
    sections: [
      {
        heading: "Reviewed listings",
        body: [
          "Every new listing is checked by an admin before it goes live. Admins can hide a listing or send it back to the host for changes at any time.",
        ],
      },
      {
        heading: "Genuine reviews",
        body: [
          "Only guests who booked a stay can review it, and reviews are tied to that guest's account.",
        ],
      },
      {
        heading: "Protect your account",
        list: [
          "Use a password you don't use on other sites.",
          "Log out on shared or public computers.",
          "We will never ask for your password in a message.",
        ],
      },
      {
        heading: "Stay safe off the platform",
        list: [
          "Keep conversations in Messages so there is a record.",
          "This site never asks for payment. Don't send money to anyone who asks you to pay outside a booking.",
          "In an emergency, contact local emergency services first.",
        ],
      },
      {
        heading: "Report a concern",
        body: [
          "If a listing, message or review looks wrong, email support@insanestays.example with a link and a short description. Hosts can also use Contact admin.",
        ],
      },
    ],
  },
  {
    slug: "cancellation",
    group: "Support",
    title: "Cancellation options",
    intro: "What happens when plans change.",
    sections: [
      {
        heading: "Guests",
        list: [
          "Cancel any confirmed booking from Trips, at any time before check-in.",
          "Cancelling frees the dates right away so other guests can book them.",
          "No payment is taken on this site, so there is nothing to refund.",
          "A cancelled booking can't be restored. Book the dates again if they're still open.",
        ],
      },
      {
        heading: "Hosts",
        body: [
          "Hosts see cancellations in Reservations. To stop new bookings, change your listing's available dates. Existing bookings stay in place.",
        ],
      },
    ],
  },
  {
    slug: "accessibility",
    group: "Support",
    title: "Accessibility",
    intro:
      "We want Insane Stays to work for everyone, including people who use a keyboard, screen reader, zoom or reduced motion.",
    sections: [
      {
        heading: "What we support",
        list: [
          "Keyboard navigation for menus, search, booking and dialogs.",
          "Labels on buttons, form fields and photos for screen readers.",
          "Light, dark and system appearance, chosen in Account settings or the footer.",
          "The home page slideshow stops when your device asks for reduced motion, and has a pause button.",
          "Layouts that work on phones and when the browser is zoomed in.",
        ],
      },
      {
        heading: "Accessibility of a stay",
        body: [
          "Listing pages show the information each host provides. If you need step-free access or other features, message the host before booking.",
        ],
      },
      {
        heading: "Tell us about a problem",
        body: [
          "If something is hard to use, email support@insanestays.example with the page and what happened. We'll look into it.",
        ],
      },
    ],
  },

  // ---------------- HOSTING ----------------
  {
    slug: "host-resources",
    group: "Hosting",
    title: "Host resources",
    intro: "Everything you need to get a listing live and keep it booked.",
    sections: [
      {
        heading: "Get your listing live",
        list: [
          "Create a host account and log in.",
          "Choose Add listing and enter the address, price per night and guest limit.",
          "Add clear photos. The first photo is used as the cover.",
          "Set the dates your place can be booked.",
          "Submit. An admin reviews the listing, and you'll see its status in Listings.",
        ],
      },
      {
        heading: "Managing bookings",
        list: [
          "New bookings appear in Reservations as soon as a guest books.",
          "Answer guest questions in Inbox.",
          "Check Analytics to see bookings and earnings over time.",
        ],
      },
      {
        heading: "Tips for more bookings",
        list: [
          "Use bright, wide photos of every room.",
          "Keep your available dates up to date so guests don't hit blocked dates.",
          "Reply to messages quickly.",
        ],
      },
    ],
  },
  {
    slug: "hosting-standards",
    group: "Hosting",
    title: "Hosting standards",
    intro: "What we check before a listing is published, and what we expect from hosts.",
    sections: [
      {
        heading: "Listing requirements",
        list: [
          "A real address, title and description that match the place.",
          "Photos of the actual property, without watermarks or contact details.",
          "An accurate nightly price and maximum number of guests.",
        ],
      },
      {
        heading: "Hosting responsibly",
        list: [
          "Honor confirmed bookings.",
          "Follow local laws, permits and building rules for short-term rentals.",
          "Treat every guest fairly. Discrimination of any kind isn't allowed.",
        ],
      },
      {
        heading: "When we take action",
        body: [
          "Admins may send a listing back for changes, or hide it, if it breaks these standards.",
        ],
      },
    ],
  },

  // ---------------- COMPANY ----------------
  {
    slug: "about",
    group: "Insane Stays",
    title: "About Insane Stays",
    intro:
      "Insane Stays is a vacation rental marketplace built as a CMPE 202 team project at San José State University.",
    sections: [
      {
        heading: "What we built",
        body: [
          "Guests can search for stays, see live availability, book, save favorites, leave reviews and message hosts. Hosts can list properties and manage reservations. Admins review listings and help hosts.",
        ],
      },
      {
        heading: "How it runs",
        body: [
          "The site is a React app with a Node.js and PostgreSQL backend, hosted on AWS.",
        ],
      },
      {
        heading: "A student project",
        body: [
          "This is a class project, not a commercial business. Listings are sample data, no real payments are taken, and no real stays are booked.",
        ],
      },
    ],
  },
  {
    slug: "how-it-works",
    group: "Insane Stays",
    title: "How it works",
    intro: "Three kinds of accounts, one marketplace.",
    sections: [
      {
        heading: "Guests",
        list: [
          "Search, compare and save places to your Wishlist.",
          "Book open dates and get an instant confirmation.",
          "Message the host, then leave a review after your stay.",
        ],
      },
      {
        heading: "Hosts",
        list: [
          "List a property with photos, a price and available dates.",
          "Wait for admin approval, then start taking bookings.",
          "Manage reservations, messages and analytics in one place.",
        ],
      },
      {
        heading: "Admins",
        list: [
          "Review new listings and approve, hide or send them back.",
          "Answer hosts in the support inbox.",
        ],
      },
    ],
  },

  // ---------------- LEGAL ----------------
  {
    slug: "privacy",
    group: "Legal",
    title: "Privacy Policy",
    updated: true,
    intro:
      "This policy explains what information Insane Stays collects, why, and the choices you have.",
    sections: [
      {
        heading: "Information you give us",
        list: [
          "Account details: your name, email address, password (stored only as a secure hash) and account type.",
          "Bookings: the property, dates, number of guests and price.",
          "Content you create: listings and photos (hosts), reviews, wishlist items and messages.",
        ],
      },
      {
        heading: "Information stored on your device",
        body: [
          "We use your browser's local storage, not tracking cookies. It keeps you signed in and remembers your light or dark appearance. You can see and clear these on the Your privacy choices page.",
        ],
      },
      {
        heading: "How we use information",
        list: [
          "To run your account, take bookings and show your trips.",
          "To let guests and hosts message each other.",
          "To review listings and keep the site safe.",
        ],
      },
      {
        heading: "What we don't do",
        list: [
          "We don't sell or rent your personal information.",
          "We don't use advertising or cross-site tracking.",
          "We don't take or store payment card details.",
        ],
      },
      {
        heading: "Who else sees your information",
        list: [
          "Hosts see the name, email, dates and guest count for bookings at their property.",
          "Reviews you post are shown publicly on the listing.",
          "Google Maps shows maps, address suggestions and nearby places. Your browser sends map requests directly to Google.",
          "Open-Meteo provides weather for a stay's location.",
          "Unsplash serves some listing and home page photos.",
          "Amazon Web Services (AWS) hosts the site and database.",
        ],
      },
      {
        heading: "Keeping data safe",
        body: [
          "Passwords are hashed. Connections to the site use HTTPS, and access to the database is limited to the app.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You can see and update your details in Account settings. To get a copy of your data or have your account deleted, email support@insanestays.example. Depending on where you live, laws such as the California Consumer Privacy Act (CCPA) or the GDPR may give you more rights, and we'll honor them.",
        ],
      },
      {
        heading: "Children",
        body: ["Insane Stays isn't intended for anyone under 18."],
      },
      {
        heading: "Changes",
        body: [
          "If we change this policy, we'll update the date at the top of this page.",
        ],
      },
    ],
  },
  {
    slug: "terms",
    group: "Legal",
    title: "Terms of Service",
    updated: true,
    intro:
      "By creating an account or using Insane Stays, you agree to these terms.",
    sections: [
      {
        heading: "About the service",
        body: [
          "Insane Stays is a student project that lets guests find and book stays and lets hosts list them. Listings are sample data and no real payments are taken.",
        ],
      },
      {
        heading: "Your account",
        list: [
          "You must be at least 18 and give accurate information.",
          "You're responsible for activity on your account and for keeping your password safe.",
        ],
      },
      {
        heading: "Bookings",
        list: [
          "A booking is confirmed when the site shows it in Trips.",
          "Stays are 1 to 14 nights, within the dates the host has made available.",
          "Guests can cancel as described in Cancellation options.",
        ],
      },
      {
        heading: "Host responsibilities",
        body: [
          "Hosts must describe listings accurately, follow our Hosting standards, and comply with local laws. Listings appear only after admin approval.",
        ],
      },
      {
        heading: "Content",
        body: [
          "You keep ownership of the photos, reviews and messages you post, and you let us show them on the site. Don't post anything illegal, misleading, hateful, or that you don't have the right to share.",
        ],
      },
      {
        heading: "Things you may not do",
        list: [
          "Use the site for fraud, spam or harassment.",
          "Try to access accounts or data that aren't yours.",
          "Interfere with how the site works.",
        ],
      },
      {
        heading: "Ending accounts",
        body: [
          "We may hide content or close accounts that break these terms. You can stop using the site at any time.",
        ],
      },
      {
        heading: "No warranty",
        body: [
          "The site is provided as is for educational purposes, without guarantees that it will always be available or error free.",
        ],
      },
      {
        heading: "Contact",
        body: ["Questions about these terms: support@insanestays.example."],
      },
    ],
  },
  {
    slug: "cookies",
    group: "Legal",
    title: "Cookie Policy",
    updated: true,
    intro: "Short version: we don't use advertising or tracking cookies.",
    sections: [
      {
        heading: "What we store",
        body: [
          "Instead of cookies, Insane Stays uses your browser's local storage for two things that are needed for the site to work:",
        ],
        list: [
          "Sign-in: a session token so you stay logged in.",
          "Appearance: your light, dark or system choice.",
        ],
      },
      {
        heading: "Third-party services",
        body: [
          "Pages with a map load Google Maps, which may set its own cookies under Google's privacy policy. We don't use analytics, ad networks or social media trackers.",
        ],
      },
      {
        heading: "Managing storage",
        body: [
          "Go to Your privacy choices to see what's stored and clear it, or clear site data in your browser's settings.",
        ],
      },
    ],
  },
  {
    slug: "privacy-choices",
    group: "Legal",
    title: "Your privacy choices",
    intro:
      "See exactly what Insane Stays keeps on this device, and clear it if you want.",
    choices: true,
    sections: [
      {
        heading: "We don't sell or share your data",
        body: [
          "Insane Stays doesn't sell personal information or share it for cross-context behavioral advertising, so there's nothing to opt out of. This applies to everyone, including California residents under the CCPA.",
        ],
      },
      {
        heading: "Account data",
        body: [
          "To get a copy of your account data or have it deleted, email support@insanestays.example from the email address on your account.",
        ],
      },
    ],
  },
];

export const INFO_GROUPS = ["Support", "Hosting", "Insane Stays", "Legal"];

export function findInfoPage(slug) {
  return INFO_PAGES.find((page) => page.slug === slug) || null;
}

export function infoPath(slug) {
  return `/${slug}`;
}
