import { Phase1AnalyticsPanel } from "@/components/ai/Phase1AnalyticsPanel";
import { RecommendationList } from "@/components/ai/RecommendationList";
import WastePredictionPanel from "@/components/ai/WastePredictionPanel";
import MeasuredWastePanel from "@/components/ai/MeasuredWastePanel";
import MeasurementReadinessPanel from "@/components/ai/MeasurementReadinessPanel";
import { Layout } from "@/components/Layout";

const AnalyticsOverview = ({ embedded = false }: { embedded?: boolean }) => {
  const content = (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8">
      <div>
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">Smart Waste Platform</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Analytics and AI overview</h1>
      </div>

      <Phase1AnalyticsPanel />
      <WastePredictionPanel />
      <MeasuredWastePanel />
      <MeasurementReadinessPanel />

      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">AI recommendations</h2>
        <div className="mt-4">
          <RecommendationList />
        </div>
      </div>
    </div>
  );

  return embedded ? content : <Layout>{content}</Layout>;
};

export default AnalyticsOverview;
