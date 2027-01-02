import { ExternalLink } from "lucide-react";

import { Button } from "@/components/ui/button";

/** New dinner ideas, on HelloFresh's own site. */
export function HelloFreshLink() {
  return (
    <Button asChild variant="secondary" size="sm">
      <a
        href="https://www.hellofresh.ca/recipes"
        target="_blank"
        rel="noreferrer"
      >
        HelloFresh ideas <ExternalLink />
      </a>
    </Button>
  );
}
