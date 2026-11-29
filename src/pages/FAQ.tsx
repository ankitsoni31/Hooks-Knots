import { motion } from "framer-motion";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";

export interface FAQItem {
  question: string;
  answer: string;
}

const faqItems: FAQItem[] = [
  {
    question: "What is Hooks & Knots?",
    answer:
      "Hooks & Knots is a handmade crochet brand offering beautiful crochet flowers, bouquets, accessories, keychains, plushies and unique handmade gifts.",
  },
  {
    question: "What types of crochet products are available?",
    answer:
      "Hooks & Knots offers different crochet products, including handmade flowers, bouquets, accessories, keychains, plushies and gift boxes.",
  },
  {
    question: "Are crochet flowers a good gift?",
    answer:
      "Yes, crochet flowers make thoughtful and long-lasting decorative gifts for birthdays, anniversaries and other special occasions.",
  },
  {
    question: "How do I choose the perfect crochet bouquet?",
    answer:
      "Choose a crochet bouquet based on your preferred flower style, colours, design and the occasion.",
  },
  {
    question: "Can I buy handmade crochet gifts online?",
    answer:
      "You can explore the available handmade crochet products on Hooks & Knots and follow the website's ordering process to purchase your preferred items.",
  },
  {
    question: "What are crochet keychains used for?",
    answer:
      "Crochet keychains are handmade decorative accessories that can be attached to keys, handbags, backpacks and other personal belongings.",
  },
  {
    question: "Are crochet plushies good gifts?",
    answer:
      "Yes, crochet plushies make cute and thoughtful gifts for birthdays, celebrations and special occasions.",
  },
  {
    question: "How long do crochet flowers last?",
    answer:
      "Unlike fresh flowers, crochet flowers do not naturally wilt. With proper care, they can remain beautiful for a long time.",
  },
  {
    question: "Where can I find unique handmade gifts?",
    answer:
      "You can explore Hooks & Knots for handmade crochet bouquets, flowers, accessories, plushies, keychains and gift boxes.",
  },
  {
    question: "How should I care for crochet products?",
    answer:
      "Keep crochet products clean and dry, avoid rough handling and follow the care instructions provided for individual products.",
  },
  {
    question: "What occasions are suitable for giving crochet gifts?",
    answer:
      "Crochet gifts are suitable for birthdays, anniversaries, Valentine's Day, Mother's Day, celebrations and other special occasions.",
  },
  {
    question:
      "What is the difference between crochet flowers and real flowers?",
    answer:
      "Real flowers are natural and may wilt over time, while crochet flowers are yarn-based handmade creations that can be kept as decorative keepsakes.",
  },
  {
    question: "How can I order from Hooks & Knots?",
    answer:
      "Browse the available categories and products on the Hooks & Knots website, select your preferred items and follow the available checkout process.",
  },
];

const faqJsonLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqItems.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: {
      "@type": "Answer",
      text: item.answer,
    },
  })),
};

export default function FAQPage() {
  return (
    <div className="pt-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="FAQ — Hooks & Knots | Handmade Crochet Gifts & Products"
        description="Find answers to frequently asked questions about Hooks & Knots handmade crochet products, ordering, care instructions, gifting ideas and more."
        keywords="Hooks & Knots FAQ, Crochet FAQ, Handmade Crochet Questions, Crochet Gifts FAQ, Crochet Flowers FAQ"
        canonicalPath="/faq"
        jsonLd={faqJsonLd}
      />

      {/* Hero Header */}
      <section className="py-16 md:py-20 bg-white border-b border-[#DCCFC0]/20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <div className="inline-flex items-center justify-center w-14 h-14 bg-[#E66B5B]/10 rounded-2xl mb-6">
              <HelpCircle className="w-7 h-7 text-[#E66B5B]" />
            </div>
            <h1 className="font-serif text-3xl md:text-4xl lg:text-5xl font-bold text-[#232427] mb-4">
              Frequently Asked Questions
            </h1>
            <p className="text-[#5A5A5A] text-base md:text-lg leading-relaxed font-sans max-w-2xl mx-auto">
              Everything you need to know about our handmade crochet products,
              ordering process, care instructions and more.
            </p>
          </motion.div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="py-16 md:py-24">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
          >
            <Accordion type="single" collapsible className="space-y-3">
              {faqItems.map((item, index) => (
                <AccordionItem
                  key={index}
                  value={`item-${index}`}
                  className="bg-white border border-[#DCCFC0]/30 rounded-xl px-6 data-[state=open]:shadow-md data-[state=open]:border-[#E66B5B]/30 transition-all duration-300"
                >
                  <AccordionTrigger className="text-left font-serif text-base font-semibold text-[#232427] hover:text-[#E66B5B] py-5 hover:no-underline [&[data-state=open]]:text-[#E66B5B]">
                    <span className="flex items-start gap-3">
                      <span className="text-[#E66B5B]/60 text-sm font-sans font-medium mt-0.5 shrink-0">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      {item.question}
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="text-sm text-[#5A5A5A] leading-relaxed pb-5 font-sans pl-9">
                    {item.answer}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </motion.div>

          {/* CTA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
            className="mt-16 text-center"
          >
            <div className="bg-white rounded-2xl border border-[#DCCFC0]/30 p-8 md:p-10">
              <h2 className="font-serif text-xl md:text-2xl font-bold text-[#232427] mb-3">
                Still Have Questions?
              </h2>
              <p className="text-sm text-[#5A5A5A] mb-6 font-sans max-w-md mx-auto">
                Can't find what you're looking for? Feel free to reach out and
                we'll be happy to help.
              </p>
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 px-8 py-3.5 bg-[#232427] text-white text-sm font-semibold rounded-full hover:bg-[#E66B5B] transition-all duration-300 font-sans"
              >
                Contact Us
              </Link>
            </div>
          </motion.div>
        </div>
      </section>
    </div>
  );
}
