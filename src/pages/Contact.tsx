import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, MapPin, MessageCircle, Phone, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Layout } from "@/components/Layout";

const CONTACT_EMAIL = "info@swm.gov.rw";
const CONTACT_PHONE = "+250788000000";

const Contact = () => {
  const [name, setName] = useState("");
  const [replyAddress, setReplyAddress] = useState("");
  const [subject, setSubject] = useState("Smart Waste Rwanda enquiry");
  const [message, setMessage] = useState("");

  const openEmailDraft = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = [
      name.trim() ? `Name: ${name.trim()}` : "",
      replyAddress.trim() ? `Reply email: ${replyAddress.trim()}` : "",
      "",
      message.trim(),
    ].filter(Boolean).join("\n");
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject.trim() || "Smart Waste Rwanda enquiry")}&body=${encodeURIComponent(body)}`;
  };

  return (
    <Layout>
        <div>
        <section className="border-b border-border/60 bg-muted/35">
          <div className="container py-14 md:py-20">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-primary"><MessageCircle className="h-4 w-4" /> Contact Smart Waste Rwanda</p>
            <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-tight md:text-5xl">Talk to our team</h1>
            <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">For help with an account, a waste report, collection coordination, or a partnership enquiry, use the contact details below.</p>
          </div>
        </section>

        <section className="container grid gap-12 py-12 md:grid-cols-[0.8fr_1.2fr] md:py-16">
          <div>
            <h2 className="font-display text-2xl font-bold">Contact details</h2>
            <div className="mt-6 divide-y divide-border border-y border-border">
              <a href={`mailto:${CONTACT_EMAIL}`} className="flex items-start gap-4 py-5 hover:text-primary">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Mail className="h-5 w-5" /></span>
                <span><span className="block text-xs text-muted-foreground">Email</span><span className="mt-1 block font-medium">{CONTACT_EMAIL}</span></span>
              </a>
              <a href={`tel:${CONTACT_PHONE}`} className="flex items-start gap-4 py-5 hover:text-primary">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><Phone className="h-5 w-5" /></span>
                <span><span className="block text-xs text-muted-foreground">Phone</span><span className="mt-1 block font-medium">+250 788 000 000</span></span>
              </a>
              <div className="flex items-start gap-4 py-5">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary"><MapPin className="h-5 w-5" /></span>
                <span><span className="block text-xs text-muted-foreground">Location</span><span className="mt-1 block font-medium">Kigali, Rwanda</span></span>
              </div>
            </div>
            <div className="mt-6 border-l-2 border-primary pl-4">
              <p className="text-sm font-semibold">Need help on a phone?</p>
              <p className="mt-1 text-sm text-muted-foreground">Open the phone simulator to sign in, review a report, or access USSD menus.</p>
              <Button asChild variant="link" className="mt-2 h-auto p-0"><Link to="/ussd">Open phone simulator<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
            </div>
          </div>

          <div className="border-t border-border pt-6 md:border-l md:border-t-0 md:pl-10 md:pt-0">
            <h2 className="font-display text-2xl font-bold">Send an enquiry</h2>
            <p className="mt-2 text-sm text-muted-foreground">Your message opens as a draft in your email application. Review it there before sending.</p>
            <form onSubmit={openEmailDraft} className="mt-6 space-y-5">
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2"><Label htmlFor="contact-name">Name</Label><Input id="contact-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" maxLength={100} placeholder="Your name" /></div>
                <div className="space-y-2"><Label htmlFor="contact-email">Reply email</Label><Input id="contact-email" type="email" value={replyAddress} onChange={(event) => setReplyAddress(event.target.value)} autoComplete="email" maxLength={254} placeholder="you@example.com" /></div>
              </div>
              <div className="space-y-2"><Label htmlFor="contact-subject">Subject</Label><Input id="contact-subject" value={subject} onChange={(event) => setSubject(event.target.value)} required maxLength={140} /></div>
              <div className="space-y-2"><Label htmlFor="contact-message">Message</Label><Textarea id="contact-message" value={message} onChange={(event) => setMessage(event.target.value)} required minLength={10} maxLength={4000} rows={6} placeholder="How can we help?" /></div>
              <Button type="submit" disabled={message.trim().length < 10}><Send className="mr-2 h-4 w-4" />Open email draft</Button>
            </form>
          </div>
        </section>
        </div>
    </Layout>
  );
};

export default Contact;