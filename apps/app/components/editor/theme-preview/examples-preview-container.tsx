import { cn } from "@repo/design-system/lib/utils";
import { Suspense } from "react";
import { SkeletonBox } from "@/components/clean/skeleton";

/** The code's own square while its drawing code loads: where it will sit, at its size. */
const CodeSkeleton = () => (
  <div className="flex size-full items-center justify-center [container-type:size]">
    <SkeletonBox
      height="min(100cqw, 100cqh)"
      radius={0}
      width="min(100cqw, 100cqh)"
    />
  </div>
);

const ExamplesPreviewContainer = ({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) => {
  return (
    <div className={cn("space-y-6", className)}>
      <div className="@container mt-0 h-full w-full space-y-6 flex items-center justify-center">
        <Suspense fallback={<CodeSkeleton />}>{children}</Suspense>
      </div>
    </div>
  );
};

export default ExamplesPreviewContainer;
