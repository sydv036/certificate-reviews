export function getMobileResponsiveStyle(hideSiteHeader = true): string {
  const hideHeaderRule = hideSiteHeader
    ? ".stitch-shared-header { display: none !important; }\n"
    : "";

  return `<style data-mobile-fix="true">
${hideHeaderRule}html,
body {
  max-width: 100%;
  overflow-x: hidden;
}

img,
svg,
video,
table,
pre {
  max-width: 100%;
}

pre {
  overflow-x: auto;
  -webkit-overflow-scrolling: touch;
}

code {
  overflow-wrap: anywhere;
  word-break: break-word;
}

pre code {
  overflow-wrap: normal;
  word-break: normal;
}

/* Sticky offsets adjusted after removing site header */
[data-question-id],
[data-stitch-session] [data-question-id],
[data-stitch-session] [data-study-feedback] {
  scroll-margin-top: calc(var(--stitch-exam-header-height, 64px) + 12px) !important;
}

@media (min-width: 992px) {
  .practice-session-sidebar {
    top: calc(var(--stitch-exam-header-height, 64px) + 16px) !important;
  }
}

/* Tablet & Mobile: sidebar does not stick, use drawer */
@media (max-width: 991.98px) {
  .practice-session-sidebar {
    position: static !important;
    top: auto !important;
  }

  .practice-session-workspace {
    gap: 16px !important;
  }
}

/* Mobile (<= 767px) */
@media (max-width: 767.98px) {
  #questionCanvas {
    padding-top: 12px !important;
  }

  .practice-session-workspace {
    padding: 12px !important;
  }

  fieldset[data-question-id] {
    padding: 16px 12px !important;
  }

  .practice-question-content,
  .practice-question-content p,
  .practice-question-content li {
    font-size: 16px !important;
    line-height: 1.6 !important;
  }

  .practice-options-list,
  .practice-question-answer-box [role="radiogroup"] {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .practice-question-answer-box label,
  .practice-question-tools button,
  .practice-map-filters button,
  .practice-study-reset,
  .practice-mobile-navigation button,
  [data-session-drawer-toggle] {
    min-height: 44px;
  }

  [data-stitch-session] .practice-mobile-navigation {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 45;
    padding-bottom: calc(8px + env(safe-area-inset-bottom, 0px)) !important;
  }

  [data-stitch-session] [data-exam-form] {
    padding-bottom: calc(108px + env(safe-area-inset-bottom, 0px)) !important;
  }
}

/* Small phones (<= 639px) */
@media (max-width: 639.98px) {
  .practice-session-header .practice-session-toolbar {
    min-height: 52px !important;
    padding: 8px 12px !important;
    gap: 8px !important;
  }

  .practice-session-header .practice-session-identity {
    min-width: 0;
    flex: 1 1 auto;
  }

  .practice-session-header h1 {
    font-size: 0.9375rem !important;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .practice-study-overview {
    padding-left: 12px !important;
    padding-right: 12px !important;
  }

  .practice-filter-toolbar {
    display: flex;
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .practice-map-filters {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }

  .practice-map-filters button {
    flex: 1 1 auto;
    min-height: 44px;
    padding: 8px 10px;
  }

  .practice-study-reset {
    width: 100% !important;
    justify-content: center;
    min-height: 44px;
  }
}
</style>`;
}
