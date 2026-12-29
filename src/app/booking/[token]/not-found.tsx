import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function BookingNotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1 bg-background py-12">
        <div className="mx-auto w-full max-w-6xl px-4">
          <Card className="mx-auto max-w-lg border border-border bg-card py-6 ring-0">
            <CardHeader className="gap-2 px-6">
              <CardTitle className="text-2xl font-semibold text-foreground">
                Booking not found
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 px-6">
              <p className="text-sm leading-relaxed text-muted-foreground">
                We could not find a reservation matching this link. Please check
                that you copied the full booking URL, or contact Talent Bridge
                Ethiopia for help.
              </p>
              <Button asChild>
                <Link href="/">Back to event page</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
