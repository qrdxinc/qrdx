"use client";

import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/clean/skeleton";
import {
  SidebarButton,
  SidebarSection,
} from "@/components/community/browse-sidebar";
import { useCommunityTagCounts } from "@/lib/hooks/themes/use-community-themes";
import { useSessionGuard } from "@/lib/hooks/use-gaurds";
import type { CommunityFilterOption } from "@/types/community";

interface CommunitySidebarProps {
  filter: CommunityFilterOption;
  selectedTags: string[];
  onFilterChange: (filter: CommunityFilterOption) => void;
  onTagToggle: (tag: string) => void;
}

/** Tags as themes carry them, with typical counts, for the tags' skeleton. */
const SAMPLE_TAGS = [
  { tag: "blue", count: 4 },
  { tag: "minimal", count: 3 },
  { tag: "black and white", count: 2 },
  { tag: "dots", count: 2 },
  { tag: "rounded", count: 1 },
];

const filterItems = [
  { value: "all" as const, label: "All themes" },
  { value: "mine" as const, label: "My themes" },
  { value: "liked" as const, label: "Liked themes" },
];

export function CommunitySidebarContent({
  filter,
  selectedTags,
  onFilterChange,
  onTagToggle,
}: CommunitySidebarProps) {
  const more = useTranslations("community.more");
  const { data: tagCounts = [], isLoading: isLoadingTags } =
    useCommunityTagCounts();
  const { checkValidSession } = useSessionGuard();

  const handleFilterClick = (value: CommunityFilterOption) => {
    if (value === "mine" || value === "liked") {
      if (!checkValidSession("community_action")) return;
    }
    onFilterChange(value);
  };

  return (
    <>
      {filterItems.map((item) => (
        <SidebarButton
          active={filter === item.value}
          key={item.value}
          onClick={() => handleFilterClick(item.value)}
          strong
        >
          {item.label}
        </SidebarButton>
      ))}

      <Skeleton
        data={isLoadingTags ? null : tagCounts}
        label={more("loading")}
        sample={SAMPLE_TAGS}
      >
        {(tags) =>
          tags.length > 0 && (
            <SidebarSection title="Tags">
              {tags.map(({ tag, count }) => (
                <SidebarButton
                  active={selectedTags.includes(tag)}
                  count={count}
                  key={tag}
                  onClick={() => onTagToggle(tag)}
                >
                  {tag}
                </SidebarButton>
              ))}
            </SidebarSection>
          )
        }
      </Skeleton>
    </>
  );
}
