import { useState } from "react";
import { motion } from "framer-motion";
import {
  Send,
  Mail,
  Clock,
  MapPin,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { InstagramIcon as Instagram } from "@/components/icons/InstagramIcon";
import { Link } from "react-router-dom";
import Seo from "@/components/seo/Seo";
import api from "@/services/api";

const contactInfo = [
  {
    icon: Instagram,
    label: "Instagram",
    value: "@hooksxknots",
    href: "https://instagram.com/hooksxknots",
    description: "Follow us for the latest creations",
  },
  {
    icon: MessageCircle,
    label: "WhatsApp",
    value: "+91 79 7768 1675",
    href: "https://wa.me/917977681675",
    description: "Chat with us for custom orders",
  },
  {
    icon: Mail,
    label: "Email",
    value: "hello@hooksxknots.com",
    href: "mailto:hello@hooksxknots.com",
    description: "For business inquiries",
  },
];

export default function ContactPage() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
  });
  const [status, setStatus] = useState<
    "idle" | "submitting" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    if (!formData.name.trim() || formData.name.trim().length < 2) {
      errors.name = "Full name is required (at least 2 characters).";
    }
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!formData.email.trim()) {
      errors.email = "Email address is required.";
    } else if (!emailPattern.test(formData.email.trim())) {
      errors.email = "Please enter a valid email address.";
    }
    if (!formData.subject.trim() || formData.subject.trim().length < 2) {
      errors.subject = "Subject is required.";
    }
    if (!formData.message.trim() || formData.message.trim().length < 10) {
      errors.message = "Message must be at least 10 characters.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setStatus("submitting");
    setStatusMessage("");
    setFieldErrors({});

    try {
      const res = await api.post("/contact", {
        name: formData.name.trim(),
        email: formData.email.trim(),
        subject: formData.subject.trim(),
        message: formData.message.trim(),
      });
      setStatus("success");
      setStatusMessage(
        res.data.message ||
          "Thank you for your message! We will get back to you soon."
      );
      setFormData({ name: "", email: "", subject: "", message: "" });
    } catch (err: any) {
      setStatus("error");
      const msg =
        err.response?.data?.message ||
        "Failed to send message. Please try again later.";
      setStatusMessage(msg);
    }
  };

  const handleChange = (
    field: string,
    value: string
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  return (
    <div className="pt-20 bg-[#F8F6F2] min-h-screen">
      <Seo
        title="Contact Us — Hooks & Knots | Handmade Crochet Gifts"
        description="Get in touch with Hooks & Knots for questions about handmade crochet products, custom orders, collaborations or any inquiries. We'd love to hear from you!"
        keywords="Contact Hooks & Knots, Handmade Crochet Inquiry, Custom Crochet Orders, Crochet Gifts Contact"
        canonicalPath="/contact"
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
              <Mail className="w-7 h-7 text-[#E66B5B]" />
            </div>
            <h1 className="font-serif text-3xl md:text-4xl lg:text-5xl font-bold text-[#232427] mb-4">
              Get in Touch
            </h1>
            <p className="text-[#5A5A5A] text-base md:text-lg leading-relaxed font-sans max-w-2xl mx-auto">
              We'd love to hear from you! Have a question about our crochet
              products, an order or anything else? Feel free to contact us.
              We're happy to help.
            </p>
          </motion.div>
        </div>
      </section>

      {/* Content */}
      <section className="py-16 md:py-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-2 gap-12 lg:gap-16">
            {/* Contact Info Column */}
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="space-y-6"
            >
              <div>
                <h2 className="font-serif text-xl md:text-2xl font-bold text-[#232427] mb-2">
                  Contact Information
                </h2>
                <p className="text-sm text-[#5A5A5A] font-sans">
                  Reach out to us through any of the following channels.
                </p>
              </div>

              <div className="space-y-4">
                {contactInfo.map((contact, index) => (
                  <motion.a
                    key={contact.label}
                    href={contact.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    initial={{ opacity: 0, y: 15 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: 0.4,
                      delay: 0.2 + index * 0.08,
                    }}
                    className="flex items-start gap-4 p-5 bg-white rounded-2xl border border-[#DCCFC0]/20 hover:border-[#E66B5B]/30 hover:shadow-md transition-all duration-300 group"
                  >
                    <div className="w-11 h-11 rounded-xl bg-[#E66B5B]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#E66B5B]/20 transition-colors duration-300">
                      <contact.icon className="w-5 h-5 text-[#E66B5B]" />
                    </div>
                    <div>
                      <p className="text-xs font-semibold tracking-wider uppercase text-[#E66B5B] mb-0.5 font-sans">
                        {contact.label}
                      </p>
                      <p className="text-sm font-semibold text-[#232427] font-sans">
                        {contact.value}
                      </p>
                      <p className="text-xs text-[#5A5A5A] mt-0.5 font-sans">
                        {contact.description}
                      </p>
                    </div>
                  </motion.a>
                ))}
              </div>

              {/* Additional info */}
              <div className="flex flex-col sm:flex-row gap-4 pt-2">
                <div className="flex items-center gap-3 text-sm text-[#5A5A5A] font-sans">
                  <Clock className="w-4 h-4 text-[#E66B5B]" />
                  <span>Mon – Sat: 10am – 7pm</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-[#5A5A5A] font-sans">
                  <MapPin className="w-4 h-4 text-[#E66B5B]" />
                  <span>India</span>
                </div>
              </div>

              {/* FAQ link */}
              <div className="pt-4">
                <div className="bg-white rounded-2xl border border-[#DCCFC0]/30 p-6">
                  <h3 className="font-serif text-lg font-bold text-[#232427] mb-2">
                    Looking for Quick Answers?
                  </h3>
                  <p className="text-sm text-[#5A5A5A] mb-4 font-sans">
                    Check our FAQ page for answers to commonly asked questions.
                  </p>
                  <Link
                    to="/faq"
                    className="inline-flex items-center gap-2 px-6 py-2.5 border-2 border-[#232427] text-[#232427] text-sm font-semibold rounded-full hover:bg-[#232427] hover:text-white transition-all duration-300 font-sans"
                  >
                    View FAQ
                  </Link>
                </div>
              </div>
            </motion.div>

            {/* Contact Form Column */}
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, delay: 0.2 }}
            >
              <form
                onSubmit={handleSubmit}
                noValidate
                className="bg-white rounded-2xl p-6 md:p-8 border border-[#DCCFC0]/20 space-y-5"
              >
                <h2 className="font-serif text-xl md:text-2xl font-bold text-[#232427] mb-1">
                  Send Us a Message
                </h2>
                <p className="text-sm text-[#5A5A5A] font-sans !mt-0 pb-2">
                  Fill out the form below and we'll respond as soon as possible.
                </p>

                {/* Status Banner */}
                {status === "success" && (
                  <div className="flex items-start gap-3 p-4 bg-green-50 border border-green-200 rounded-xl">
                    <CheckCircle2 className="w-5 h-5 text-green-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-green-700 font-sans">
                      {statusMessage}
                    </p>
                  </div>
                )}
                {status === "error" && (
                  <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl">
                    <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-red-700 font-sans">
                      {statusMessage}
                    </p>
                  </div>
                )}

                {/* Full Name */}
                <div>
                  <label
                    htmlFor="contact-name"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#232427]/60 mb-2 font-sans"
                  >
                    Full Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    value={formData.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    placeholder="Enter your full name"
                    className={`w-full px-4 py-3 bg-[#F8F6F2] border rounded-xl text-sm text-[#232427] placeholder:text-[#999] focus:outline-none focus:border-[#E66B5B]/50 focus:ring-2 focus:ring-[#E66B5B]/10 transition-all font-sans ${
                      fieldErrors.name
                        ? "border-red-300"
                        : "border-[#DCCFC0]/30"
                    }`}
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-red-500 mt-1 font-sans">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label
                    htmlFor="contact-email"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#232427]/60 mb-2 font-sans"
                  >
                    Email Address <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    placeholder="Enter your email address"
                    className={`w-full px-4 py-3 bg-[#F8F6F2] border rounded-xl text-sm text-[#232427] placeholder:text-[#999] focus:outline-none focus:border-[#E66B5B]/50 focus:ring-2 focus:ring-[#E66B5B]/10 transition-all font-sans ${
                      fieldErrors.email
                        ? "border-red-300"
                        : "border-[#DCCFC0]/30"
                    }`}
                  />
                  {fieldErrors.email && (
                    <p className="text-xs text-red-500 mt-1 font-sans">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                {/* Subject */}
                <div>
                  <label
                    htmlFor="contact-subject"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#232427]/60 mb-2 font-sans"
                  >
                    Subject <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="contact-subject"
                    type="text"
                    value={formData.subject}
                    onChange={(e) => handleChange("subject", e.target.value)}
                    placeholder="What is your message about?"
                    className={`w-full px-4 py-3 bg-[#F8F6F2] border rounded-xl text-sm text-[#232427] placeholder:text-[#999] focus:outline-none focus:border-[#E66B5B]/50 focus:ring-2 focus:ring-[#E66B5B]/10 transition-all font-sans ${
                      fieldErrors.subject
                        ? "border-red-300"
                        : "border-[#DCCFC0]/30"
                    }`}
                  />
                  {fieldErrors.subject && (
                    <p className="text-xs text-red-500 mt-1 font-sans">
                      {fieldErrors.subject}
                    </p>
                  )}
                </div>

                {/* Message */}
                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-semibold tracking-wider uppercase text-[#232427]/60 mb-2 font-sans"
                  >
                    Message <span className="text-red-400">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    rows={5}
                    value={formData.message}
                    onChange={(e) => handleChange("message", e.target.value)}
                    placeholder="Tell us your question, custom order idea, or anything you'd like to know..."
                    className={`w-full px-4 py-3 bg-[#F8F6F2] border rounded-xl text-sm text-[#232427] placeholder:text-[#999] focus:outline-none focus:border-[#E66B5B]/50 focus:ring-2 focus:ring-[#E66B5B]/10 transition-all resize-none font-sans ${
                      fieldErrors.message
                        ? "border-red-300"
                        : "border-[#DCCFC0]/30"
                    }`}
                  />
                  {fieldErrors.message && (
                    <p className="text-xs text-red-500 mt-1 font-sans">
                      {fieldErrors.message}
                    </p>
                  )}
                </div>

                {/* Submit */}
                <button
                  type="submit"
                  disabled={status === "submitting"}
                  className="w-full flex items-center justify-center gap-2 py-3.5 bg-[#232427] text-white text-sm font-semibold rounded-xl hover:bg-[#E66B5B] transition-all duration-300 shadow-lg shadow-[#232427]/10 hover:shadow-[#E66B5B]/20 font-sans disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {status === "submitting" ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Submit Message
                    </>
                  )}
                </button>
              </form>
            </motion.div>
          </div>
        </div>
      </section>
    </div>
  );
}
