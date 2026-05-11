import { Recycle, Mail, Phone, MapPin } from "lucide-react";

export const Footer = () => (
  <footer className="mt-24 border-t border-border/60 bg-card">
    <div className="container py-12 grid gap-10 md:grid-cols-4">
      <div className="space-y-3">
        <div className="flex items-center gap-2 font-display font-bold">
          <span className="grid h-9 w-9 place-items-center rounded-xl gradient-eco">
            <Recycle className="h-5 w-5 text-primary-foreground" />
          </span>
          Smart Waste Rwanda
        </div>
        <p className="text-sm text-muted-foreground">
          A national digital platform modernizing waste management for a cleaner, healthier Rwanda.
        </p>
      </div>
      <div>
        <h4 className="font-semibold mb-3">Platform</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>Report Waste</li><li>Schedule Pickup</li><li>Eco Rewards</li><li>Cleanest Communities</li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold mb-3">For Stakeholders</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li>Citizens</li><li>Waste Collectors</li><li>Local Authorities</li><li>National Agencies</li>
        </ul>
      </div>
      <div>
        <h4 className="font-semibold mb-3">Contact</h4>
        <ul className="space-y-2 text-sm text-muted-foreground">
          <li className="flex gap-2"><Mail className="h-4 w-4" /> info@swm.gov.rw</li>
          <li className="flex gap-2"><Phone className="h-4 w-4" /> +250 788 000 000</li>
          <li className="flex gap-2"><MapPin className="h-4 w-4" /> Kigali, Rwanda</li>
        </ul>
      </div>
    </div>
    <div className="border-t border-border/60 py-4 text-center text-xs text-muted-foreground">
      © {new Date().getFullYear()} Smart Waste Management Rwanda • National Digital Transformation Initiative
    </div>
  </footer>
);
