import { Link } from "react-router-dom";

export default function HomeSeoContent() {
  return (
    <section
      aria-label="About Hooks & Knots Handmade Crochet Gifts"
      className="py-14 md:py-16 bg-[#F8F6F2] border-t border-[#DCCFC0]/40"
    >
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 font-sans">
        <div className="max-w-3xl mb-8">
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-[#C89B3C] mb-2">
            Crafted to Last Forever
          </p>
          <h2 className="font-serif text-2xl md:text-3xl font-bold text-[#1F2937] leading-snug mb-3">
            Handmade Crochet Gifts &amp; Artisanal Creations by Hooks &amp; Knots
          </h2>
          <p className="text-sm text-[#5A5A5A] leading-relaxed">
            Welcome to Hooks &amp; Knots, your studio for thoughtful{" "}
            <strong className="font-semibold text-[#1F2937]">handmade crochet gifts</strong>{" "}
            crafted stitch by stitch in India. Every creation in our studio is
            crocheted patiently by hand from soft, long-lasting cotton and acrylic
            yarn so your keepsake never wilts, fades, or loses its shape. Whether
            you are exploring{" "}
            <Link to="/shop" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
              handmade gifts online
            </Link>{" "}
            for a special milestone, welcoming a loved one, or searching for
            unique handmade gifts filled with personal warmth and artisanal charm,
            our slow-crafted pieces are thoughtfully designed to be treasured for
            many years to come.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 text-sm text-[#5A5A5A] leading-relaxed">
          <div>
            <h3 className="font-serif text-base font-bold text-[#1F2937] mb-2">
              Crochet Flowers &amp; Bouquets
            </h3>
            <p>
              Unlike fresh stems that wither within days, our everlasting{" "}
              <Link to="/shop/flowers" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet flowers
              </Link>{" "}
              preserve their color, petal shape, and soft texture indefinitely.
              Browse our signature{" "}
              <Link to="/shop/bouquets" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet flower bouquet
              </Link>{" "}
              collection featuring hand-shaped crochet roses, pastel tulips, and
              cheerful crochet sunflowers. Each handmade crochet bouquet is neatly
              wrapped in kraft paper or satin ribbon and can be personalized with
              your favorite yarn shades, wrapping style, and a handwritten gift
              message card.
            </p>
          </div>

          <div>
            <h3 className="font-serif text-base font-bold text-[#1F2937] mb-2">
              Plushies, Keychains &amp; Gift Boxes
            </h3>
            <p>
              Our collection of handmade crochet products brings thoughtful artistry
              and everyday joy to gifting. Discover cuddly{" "}
              <Link to="/shop/plushies" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet plushies
              </Link>
              , lightweight{" "}
              <Link to="/shop/keychains" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet keychains
              </Link>
              , and handcrafted{" "}
              <Link to="/shop/accessories" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet accessories
              </Link>{" "}
              styled for tote bags, desks, and daily keepsakes. Curating a
              meaningful celebration hamper? Our ready-to-gift{" "}
              <Link to="/shop/gift-boxes" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                crochet gift boxes
              </Link>{" "}
              combine studio favorites into memorable crochet gifts for birthday
              mornings, romantic anniversaries, graduations, and heartfelt handmade
              gifts for loved ones.
            </p>
          </div>

          <div>
            <h3 className="font-serif text-base font-bold text-[#1F2937] mb-2">
              Custom Gifting Across India
            </h3>
            <p>
              From intimate family celebrations to wedding return favors, baby
              showers, and corporate hampers, Hooks &amp; Knots crafts bespoke
              crochet pieces tailored to your theme, color palette, and event
              schedule. Read{" "}
              <Link to="/about" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                our studio story
              </Link>
              , submit{" "}
              <Link to="/custom-orders" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                custom &amp; bulk crochet orders
              </Link>
              , or review{" "}
              <Link to="/shipping-policy" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                pan-India shipping times
              </Link>
              . Every parcel is carefully cushioned in protective gift packaging,
              prepared with care for safe pan-India delivery, and simple to{" "}
              <Link to="/track-order" className="text-[#1F2937] underline decoration-[#C89B3C]/60 underline-offset-2 hover:text-[#C89B3C]">
                track online
              </Link>{" "}
              from our studio right to your doorstep.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
