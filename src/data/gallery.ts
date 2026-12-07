// Gallery — UI screenshots recovered from the original Framer portfolio.
// Sources:
// - Homepage Gallery section: https://prathameshdesigns.framer.website/
// - Collections page cards: https://prathameshdesigns.framer.website/collections
// Titles, types, years, device badges, descriptions, and point texts are
// preserved verbatim from the source page data. Original display order is
// kept via imageOrder. No project associations: neither source section
// carries card-to-case-study links, so no relatedProject values are set.
// Do not mix into caseStudies / CASE_ORDER.

export type GalleryImage = {
  src: string;
  alt: string;
  w: number;
  h: number;
};

export type GalleryItem = {
  id: string;
  title: string;
  image: GalleryImage;
  type: string;
  year: string;
  /** Device badge from the homepage Gallery. Absent on collections cards. */
  device?: string;
  /** Card description from the collections page. Absent on homepage gallery items. */
  description?: string;
  imageOrder: number;
  sourceUrl: string;
};

export const galleryItems: GalleryItem[] = [
  {
    id: "timeline",
    title: "Timeline",
    image: { src: "/media/gallery/01-timeline.png", alt: "Timeline", w: 2048, h: 1456 },
    type: "Social",
    year: "2023",
    device: "Web",
    imageOrder: 1,
    sourceUrl: "https://framerusercontent.com/images/w3ByKH3BFKH40RyXclRbdeiIWg.png",
  },
  {
    id: "analytix-landing-page",
    title: "Analytix Landing Page",
    image: { src: "/media/gallery/02-analytix-landing-page.png", alt: "Analytix Landing Page", w: 2048, h: 1536 },
    type: "Landing Page",
    year: "2024",
    device: "Web",
    imageOrder: 2,
    sourceUrl: "https://framerusercontent.com/images/q0g1wtxpJ61HgbuZecseNl1Y.png",
  },
  {
    id: "check-vehicle-details",
    title: "Check Vehicle Details",
    image: { src: "/media/gallery/03-check-vehicle-details.png", alt: "Check Vehicle Details", w: 2048, h: 1536 },
    type: "Cards",
    year: "2023",
    device: "Mobile",
    imageOrder: 3,
    sourceUrl: "https://framerusercontent.com/images/zWWWGAp6ciFGOPhiwwTzvoq2Sw.png",
  },
  {
    id: "survey-statistics",
    title: "Survey Statistics",
    image: { src: "/media/gallery/04-survey-statistics.png", alt: "Survey Statistics", w: 2048, h: 1456 },
    type: "Dashboard",
    year: "2023",
    device: "Web",
    imageOrder: 4,
    sourceUrl: "https://framerusercontent.com/images/8xcHzTrOpFO1YFofUXr0OIfjt4.png",
  },
  {
    id: "redeem-rewards",
    title: "Redeem Rewards",
    image: { src: "/media/gallery/05-redeem-rewards.png", alt: "Redeem Rewards", w: 2048, h: 1456 },
    type: "Store",
    year: "2023",
    device: "Web",
    imageOrder: 5,
    sourceUrl: "https://framerusercontent.com/images/MWiUlG7KIUvX9WmUqBHbFbHCrg.png",
  },
  {
    id: "analytix-pricing-page",
    title: "Analytix Pricing Page",
    image: { src: "/media/gallery/06-analytix-pricing-page.png", alt: "Analytix Pricing Page", w: 2048, h: 1422 },
    type: "Pricing",
    year: "2024",
    device: "Web",
    imageOrder: 6,
    sourceUrl: "https://framerusercontent.com/images/7eo7pAOOtJX07vYNU9nRs0zjDU.png",
  },
  {
    id: "employee-management",
    title: "Employee Management",
    image: { src: "/media/gallery/07-employee-management.png", alt: "Employee Management", w: 2048, h: 1456 },
    type: "Masters",
    year: "2023",
    device: "Web",
    imageOrder: 7,
    sourceUrl: "https://framerusercontent.com/images/6683S0bbLGNPNq917cEasLffCak.png",
  },
  {
    id: "settings",
    title: "Settings",
    image: { src: "/media/gallery/08-settings.png", alt: "Settings", w: 2048, h: 1536 },
    type: "Menu",
    year: "2024",
    device: "Mobile",
    imageOrder: 8,
    sourceUrl: "https://framerusercontent.com/images/P18YfUbRVC9EcLpI13f6YSuXA.png",
  },
  {
    id: "client-profile-policies-purchased",
    title: "Client Profile - Policies Purchased",
    image: { src: "/media/gallery/09-client-profile-policies-purchased.png", alt: "Client Profile - Policies Purchased", w: 2048, h: 1536 },
    type: "Cards",
    year: "2023",
    device: "Mobile",
    imageOrder: 9,
    sourceUrl: "https://framerusercontent.com/images/xfO8QozQizeervZ8cuyRWmkoCFM.png",
  },
  {
    id: "appreciation-requests",
    title: "Appreciation Requests",
    image: { src: "/media/gallery/10-appreciation-requests.png", alt: "Appreciation Requests", w: 2048, h: 1456 },
    type: "Requests",
    year: "2023",
    device: "Web",
    imageOrder: 10,
    sourceUrl: "https://framerusercontent.com/images/pLAlxt3JhbUmtegTtbl1zs7xw4.png",
  },
  {
    id: "analytix-blogs-page",
    title: "Analytix Blogs Page",
    image: { src: "/media/gallery/11-analytix-blogs-page.png", alt: "Analytix Blogs Page", w: 2048, h: 1422 },
    type: "Blogs",
    year: "2024",
    device: "Web",
    imageOrder: 11,
    sourceUrl: "https://framerusercontent.com/images/u5LLofGynkm9t4LYVQKsRX4k.png",
  },
  {
    id: "sidebar-apps-calendar",
    title: "Sidebar Apps - Calendar",
    image: { src: "/media/gallery/12-sidebar-apps-calendar.png", alt: "Sidebar Apps - Calendar", w: 2048, h: 1728 },
    type: "Calendar",
    year: "2024",
    device: "Web",
    imageOrder: 12,
    sourceUrl: "https://framerusercontent.com/images/ZrioEdckyTtlqla2M9t2G62vQY.png",
  },
  {
    id: "product-or-service-cards",
    title: "Product or Service Cards",
    image: { src: "/media/gallery/13-product-or-service-cards.png", alt: "Product or Service Cards", w: 2048, h: 1456 },
    type: "Cards",
    year: "2023",
    device: "Web",
    imageOrder: 13,
    sourceUrl: "https://framerusercontent.com/images/O38LsB7jfsYODPazwszgCua9bFg.png",
  },
  {
    id: "fruits-category-subcategory-details",
    title: "Fruits - Category, Sub-Category & Details",
    image: { src: "/media/gallery/14-fruits-category-subcategory-details.png", alt: "Fruits - Category, Sub-Category & Details", w: 2048, h: 1536 },
    type: "E-commerce",
    year: "2024",
    device: "Mobile",
    imageOrder: 14,
    sourceUrl: "https://framerusercontent.com/images/G7ReUTCiI6MTUVWWLz4t6j1xTf4.png",
  },
  {
    id: "confirm-itinerary-details",
    title: "Confirm Itinerary Details",
    image: { src: "/media/gallery/15-confirm-itinerary-details.png", alt: "Confirm Itinerary Details", w: 2048, h: 1536 },
    type: "Modal",
    year: "2024",
    device: "Web",
    imageOrder: 15,
    sourceUrl: "https://framerusercontent.com/images/WYBNoZBeEKNhlLZImBsMCOSacA.png",
  },
  {
    id: "service-checklists-card",
    title: "Service Checklists (Jio)",
    image: { src: "/media/gallery/16-service-checklists-card.png", alt: "Service Checklists (Jio)", w: 6400, h: 4800 },
    type: "Web & Mobile",
    year: "2026",
    description: "Checklists for health, safety, and compliance audits in large organizations — assign centrally, complete on site, review centrally",
    imageOrder: 16,
    sourceUrl: "https://framerusercontent.com/images/w2kb2bHsAmBxRULjQo6FHiAjWyQ.png",
  },
  {
    id: "mutual-funds-app-card",
    title: "Mutual Funds App",
    image: { src: "/media/gallery/17-mutual-funds-app-card.png", alt: "Mutual Funds App", w: 2048, h: 1536 },
    type: "Mobile",
    year: "2023",
    description: "Investment dashboard: portfolio performance, risk, and fund discovery in one place.",
    imageOrder: 17,
    sourceUrl: "https://framerusercontent.com/images/zr8tX91EoKyU9Di8MtMKjtAEA.png",
  }
];
