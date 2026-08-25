import type { BestieFeedItem } from "@/features/bestie/lib/bestieFeed";

export const BESTIE_FEED_MOCK_ITEMS: BestieFeedItem[] = [
  {
    actor: { initials: "S", name: "Simon" },
    createdAt: 1_787_600_720,
    id: "bestie-dessa-update",
    kind: "message",
    priority: 100,
    reason: "Needs a reply",
    source: { label: "#dessa-learning", type: "channel" },
    summary:
      "Simon is looking for both a delivery update and the latest voice-selection explorations.",
    title: "Simon asked for the latest updates on the Dessa prototype.",
    visual: {
      messages: [
        "btw did you push the multi voice changes to the repo?",
        "did you have a few alts on the multi voice selection?",
      ],
      type: "messages",
    },
  },
  {
    actor: { initials: "PR", name: "block/buzz" },
    createdAt: 1_787_600_180,
    id: "bestie-pr-6699",
    kind: "pull-request",
    priority: 82,
    reason: "Ready for review",
    source: { label: "block/buzz #6699", type: "pull-request" },
    summary:
      "The Cmd+K prioritization work is back in draft with refreshed screenshots and a fully green desktop check set.",
    title: "Cmd+K is ready for another set of eyes.",
    visual: {
      checksPassed: 8,
      checksTotal: 8,
      number: 6699,
      repository: "block/buzz",
      reviewLabel: "Draft · awaiting reviewers",
      status: "draft",
      type: "pull-request",
    },
  },
  {
    actor: { initials: "CoS", name: "Chief of Staff" },
    createdAt: 1_787_599_520,
    id: "bestie-agent-update",
    kind: "agent-update",
    priority: 70,
    reason: "Bestie recommends attention",
    source: { label: "Chief of Staff", type: "agent" },
    summary:
      "The implementation is healthy. A visual pass is the only remaining step before inviting broader feedback.",
    title: "The build is green; the prototype needs a product pass.",
    visual: {
      completed: 3,
      steps: [
        "Desktop checks passed",
        "Interaction states covered",
        "Responsive layout verified",
        "Product review pending",
      ],
      total: 4,
      type: "agent-update",
    },
  },
];
