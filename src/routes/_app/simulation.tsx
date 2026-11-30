import { createFileRoute } from "@tanstack/react-router";
import { Page } from "@/components/page";
import {
  SimulationRequirements,
  SimulationView,
  useMissingSimulationFeatures,
} from "@/components/simulation";

export const Route = createFileRoute("/_app/simulation")({
  component: SimulationPage,
});

function SimulationPage() {
  const missing = useMissingSimulationFeatures();
  if (missing.length > 0) {
    return (
      <Page title="Device simulation">
        <p className="mb-3 text-muted-foreground">
          This browser can&apos;t run the device simulation. It needs:
        </p>
        <SimulationRequirements features={missing} />
      </Page>
    );
  }
  return <SimulationView className="h-[calc(100svh-5.75rem)] md:h-svh" />;
}
