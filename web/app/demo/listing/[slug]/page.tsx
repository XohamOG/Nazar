/**
 * A clearly labeled demo listing, used when a real listing site blocks scraping.
 * Configure the building via DEMO_* env vars so it matches a real building near the team.
 */
export const dynamic = "force-dynamic";

export default async function DemoListing({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const l = {
    title: process.env.DEMO_TITLE ?? "2 BHK flat for rent, 3rd floor, semi-furnished",
    building_name: process.env.DEMO_BUILDING_NAME ?? "Shanti Niwas CHS",
    locality: process.env.DEMO_LOCALITY ?? "Chembur East",
    city: "Mumbai",
    address: process.env.DEMO_ADDRESS ?? "Near Chembur station, Mumbai 400071",
    rent: process.env.DEMO_RENT ?? "₹42,000 / month",
    deposit: process.env.DEMO_DEPOSIT ?? "₹2,50,000",
    bhk: "2 BHK",
    availability_status: (process.env.DEMO_AVAILABILITY as "available" | "rented") ?? "available",
    availability_text: process.env.DEMO_AVAILABILITY_TEXT ?? "Available immediately",
    posted_date: process.env.DEMO_POSTED ?? "Posted 41 days ago",
    contact_phone: process.env.DEMO_OWNER_PHONE ?? "",
    latitude: Number(process.env.DEMO_LAT ?? 19.0622),
    longitude: Number(process.env.DEMO_LON ?? 72.9005),
  };
  const ld = { "@context": "https://schema.org", "@type": "Apartment", name: l.title, nazar: l };
  return (
    <main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <div className="notice">This is a demo listing made for the Nazar hackathon demo ({slug}). It is not a real rental offer.</div>
      <article className="listing panel">
        <div className="posted">
          {l.posted_date} · {l.availability_text}
        </div>
        <h1>{l.title}</h1>
        <div className="meta" style={{ color: "var(--ink-2)" }}>
          {l.building_name}, {l.locality}, {l.city}
        </div>
        <div className="rent">{l.rent}</div>
        <dl className="facts-list">
          <dt>Building</dt>
          <dd>{l.building_name}</dd>
          <dt>Address</dt>
          <dd>{l.address}</dd>
          <dt>Deposit</dt>
          <dd>{l.deposit}</dd>
          <dt>Size</dt>
          <dd>{l.bhk}</dd>
          <dt>Map pin</dt>
          <dd>
            {l.latitude}, {l.longitude}
          </dd>
          <dt>Contact</dt>
          <dd>{l.contact_phone ? `Owner: ${l.contact_phone}` : "Owner contact on request"}</dd>
        </dl>
      </article>
    </main>
  );
}
