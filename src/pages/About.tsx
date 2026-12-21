import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2, Globe2, Leaf, Recycle, ShieldCheck, Smartphone, Truck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Layout } from "@/components/Layout";
import heroImage from "@/assets/hero-eco.jpg";

const audiences = [
  { icon: Users, title: "Residents", description: "Create a local account, report waste, request a pickup, and follow updates on submitted requests." },
  { icon: Truck, title: "Collection teams", description: "Use the company workspace to coordinate assigned collection work and service areas." },
  { icon: ShieldCheck, title: "Administrators", description: "Review incoming reports, update request status, and monitor service activity." },
];

const steps = [
  { number: "01", title: "Report", description: "Choose the waste type and provide the collection location and any useful details." },
  { number: "02", title: "Coordinate", description: "Request or confirm a pickup time and keep the report reference for follow-up." },
  { number: "03", title: "Track", description: "Check the latest status and read responses attached to the report." },
];

const About = () => (
  <Layout>
    <div>
      <section className="relative isolate overflow-hidden border-b border-border/60">
        <div aria-hidden="true" className="absolute inset-0 -z-20 bg-cover bg-center" style={{ backgroundImage: `url(${heroImage})` }} />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-slate-950/75" />
        <div className="container grid min-h-[360px] items-center gap-8 py-16 text-white md:grid-cols-[minmax(0,1fr)_auto] md:py-20">
          <div className="min-w-0 max-w-3xl">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-200"><Recycle className="h-4 w-4" /> About Smart Waste Rwanda</p>
            <h1 className="mt-4 max-w-full break-words font-display text-4xl font-bold leading-tight md:text-5xl">A clearer path from waste report to collection</h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/85">Smart Waste Rwanda connects residents, collection teams, and administrators around the everyday work of reporting waste, coordinating pickups, and tracking service requests.</p>
          </div>
          <div className="hidden rounded-full border border-white/20 bg-white/10 p-7 md:grid">
            <Globe2 className="h-12 w-12 text-emerald-200" />
          </div>
        </div>
      </section>

      <section className="container grid gap-12 py-14 md:grid-cols-[0.75fr_1.25fr] md:py-20">
        <div>
          <p className="text-sm font-semibold text-primary">Our purpose</p>
          <h2 className="mt-2 font-display text-3xl font-bold">One shared service workflow</h2>
        </div>
        <div className="space-y-5 text-muted-foreground leading-relaxed">
          <p>The platform gives residents a place to submit a waste report with its location, request collection, and check progress. Authorized staff can review reports and update their status so the next step is visible to the person who submitted it.</p>
          <p>It supports access through the website and a phone-oriented USSD simulator. Live carrier USSD depends on a configured operator gateway; the simulator remains available in the browser for testing phone-based flows.</p>
          <div className="flex items-start gap-3 border-l-2 border-primary pl-4 text-foreground">
            <Leaf className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <p>Clear request details and status updates help communities and service teams coordinate local cleanup work.</p>
          </div>
        </div>
      </section>

      <section className="border-y border-border/60 bg-muted/40">
        <div className="container py-14 md:py-16">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-primary">Who it serves</p>
            <h2 className="mt-2 font-display text-3xl font-bold">A shared view for each role</h2>
          </div>
          <div className="mt-8 grid gap-8 md:grid-cols-3">
            {audiences.map(({ icon: Icon, title, description }) => (
              <article key={title} className="border-t border-border pt-5">
                <Icon className="h-6 w-6 text-primary" />
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-14 md:py-20">
        <div className="grid gap-10 md:grid-cols-[0.75fr_1.25fr]">
          <div>
            <p className="text-sm font-semibold text-primary">How it works</p>
            <h2 className="mt-2 font-display text-3xl font-bold">From report to follow-up</h2>
          </div>
          <ol className="divide-y divide-border">
            {steps.map((step) => (
              <li key={step.number} className="grid gap-3 py-5 sm:grid-cols-[3.5rem_1fr]">
                <span className="font-display text-2xl font-bold text-primary">{step.number}</span>
                <div><h3 className="font-semibold">{step.title}</h3><p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.description}</p></div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="border-t border-border/60 bg-card">
        <div className="container flex flex-col gap-5 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-primary" />
            <p className="text-sm leading-relaxed text-muted-foreground">Use the web dashboard for full account tools, or open the phone simulator for compact reporting, status, and admin workflows.</p>
          </div>
          <div className="flex shrink-0 gap-3">
            <Button asChild variant="outline"><Link to="/ussd"><Smartphone className="mr-2 h-4 w-4" />Phone access</Link></Button>
            <Button asChild><Link to="/contact">Contact us<ArrowRight className="ml-2 h-4 w-4" /></Link></Button>
          </div>
        </div>
      </section>
    </div>
  </Layout>
);

export default About;