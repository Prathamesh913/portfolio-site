// Merges localized long-form content (src/data/localized/*) over the English
// source records. Anything a locale omits falls back to English, so partial
// translation never blanks a page.

import type { CaseStudy } from "../caseStudies";
import type { BlogPost } from "../types";
import type { ExperienceItem } from "../profile";
import type { GalleryItem } from "../gallery";
import type { Lang } from "../../lib/i18n";
import { caseStudiesMr } from "./caseStudies.mr";
import { caseStudiesHi } from "./caseStudies.hi";
import {
  localizedBlogs,
  localizedExperience,
  localizedGalleryDescriptions,
  localizedGalleryTypes,
} from "./misc";

const CASE_BY_LANG: Record<string, Record<string, import("./caseStudies.mr").LocalizedCaseStudy>> = {
  mr: caseStudiesMr,
  hi: caseStudiesHi,
};

export function localizeCaseStudy(lang: Lang, base: CaseStudy): CaseStudy {
  if (lang === "en") return base;
  const loc = CASE_BY_LANG[lang]?.[base.slug];
  if (!loc) return base;
  return {
    ...base,
    summary: loc.summary ?? base.summary,
    cardSummary: loc.cardSummary ?? base.cardSummary,
    overview: loc.overview ?? base.overview,
    sections: base.sections.map((section) => {
      const local = loc.sections?.find((s) => s.id === section.id);
      if (!local) return section;
      return {
        ...section,
        heading: local.heading ?? section.heading,
        paragraphs: local.paragraphs ?? section.paragraphs,
        bullets: local.bullets ?? section.bullets,
      };
    }),
    galleriesIntro: loc.galleriesIntro ?? base.galleriesIntro,
    galleries: base.galleries.map((gallery) => {
      const local = loc.galleries?.find((g) => g.id === gallery.id);
      if (!local) return gallery;
      return {
        ...gallery,
        title: local.title ?? gallery.title,
        intro: local.intro ?? gallery.intro,
        screens: gallery.screens.map((screen, i) => {
          const localScreen = local.screens?.[i];
          if (!localScreen) return screen;
          return {
            ...screen,
            alt: localScreen.alt ?? screen.alt,
            caption: localScreen.caption ?? screen.caption,
          };
        }),
      };
    }),
    omittedNote: loc.omittedNote ?? base.omittedNote,
    reflection: loc.reflection ?? base.reflection,
  };
}

export type LocalizedExperienceItem = ExperienceItem & { summaryLine?: string };

export function localizeExperience(
  lang: Lang,
  items: ExperienceItem[]
): LocalizedExperienceItem[] {
  if (lang === "en") return items;
  const byOrg = localizedExperience[lang];
  if (!byOrg) return items;
  return items.map((item) => {
    const local = byOrg[item.org];
    if (!local) return item;
    return {
      ...item,
      highlights: local.highlights ?? item.highlights,
      supporting: local.supporting ?? item.supporting,
      summaryLine: local.summaryLine,
    };
  });
}

export function localizeBlog(lang: Lang, post: BlogPost): BlogPost {
  if (lang === "en") return post;
  const local = localizedBlogs[lang]?.[post.slug];
  if (!local) return post;
  return { ...post, title: local.title ?? post.title, description: local.description ?? post.description };
}

export function localizeGalleryItem(lang: Lang, item: GalleryItem): GalleryItem {
  if (lang === "en") return item;
  const local = localizedGalleryDescriptions[lang]?.[item.id];
  if (!local) return item;
  return { ...item, description: local.description ?? item.description };
}

export function galleryTypeLabel(lang: Lang, type: string): string {
  if (lang === "en") return type;
  return localizedGalleryTypes[lang]?.[type] ?? type;
}
