import { useEffect, useState } from "react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";
import type { CarouselApi } from "@/components/ui/carousel";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

export type Screenshot = { src: string; alt: string };

function ScreenshotCarousel({
  shots,
  startIndex,
  imageClassName,
  onSelect,
}: {
  shots: Array<Screenshot>;
  startIndex: number;
  imageClassName: string;
  onSelect?: (index: number) => void;
}) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(startIndex);

  useEffect(() => {
    if (!api) {
      return;
    }
    const update = () => setIndex(api.selectedScrollSnap());
    update();
    api.on("select", update);
    return () => {
      api.off("select", update);
    };
  }, [api]);

  return (
    <Carousel setApi={setApi} opts={{ startIndex }}>
      <CarouselContent>
        {shots.map((shot, i) => (
          <CarouselItem key={shot.src}>
            <button
              type="button"
              disabled={!onSelect}
              onClick={() => onSelect?.(i)}
              className="block w-full rounded-lg border border-border bg-muted/40 enabled:cursor-zoom-in"
            >
              <img
                src={shot.src}
                alt={shot.alt}
                className={`mx-auto block object-contain ${imageClassName}`}
              />
            </button>
          </CarouselItem>
        ))}
      </CarouselContent>
      {shots.length > 1 && (
        <div className="mt-3 flex items-center justify-center gap-3 font-sans text-sm">
          <CarouselPrevious className="static translate-none" />
          <span className="text-muted-foreground tabular-nums">
            {index + 1} / {shots.length}
          </span>
          <CarouselNext className="static translate-none" />
        </div>
      )}
    </Carousel>
  );
}

export function ScreenshotGallery({ shots }: { shots: Array<Screenshot> }) {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <div className="mb-5">
      <ScreenshotCarousel
        shots={shots}
        startIndex={0}
        imageClassName="h-80"
        onSelect={setOpenIndex}
      />
      <Dialog
        open={openIndex !== null}
        onOpenChange={(open) => !open && setOpenIndex(null)}
      >
        <DialogContent className="sm:max-w-[min(90vw,1400px)]">
          <DialogTitle className="sr-only">Screenshots</DialogTitle>
          {openIndex !== null && (
            <ScreenshotCarousel
              shots={shots}
              startIndex={openIndex}
              imageClassName="max-h-[75vh]"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
