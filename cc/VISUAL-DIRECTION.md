# Command Center Visual Direction

Status: private review candidate  
Decision source: Relay R9972, 2026-12-10 20:40 PT  
Production base: `main@86cbf107af6c245454adbed8d824920715c2a133`

## Bottom line

The Command Center uses human partner identities and does not use animated robots.

## Direction

- Keep Donna, Louis, and Nigel recognizable as human Operating Partners.
- Use the existing seated human cut-outs, readable decision cards, live status, captions, and restrained state transitions.
- Treat animation as interface feedback only: speaker state, board movement, status change, and optional celebratory effects.
- Do not introduce robot, android, mech, mascot-partner, or synthetic character replacements for the Operating Partners.
- Preserve the current private Relay/native-adapter behavior. Visual work may not impersonate a verified connection or convert a staging receipt into an acceptance claim.
- Honor `prefers-reduced-motion`; all critical information must remain readable with motion disabled.

## Acceptance test

A candidate passes this visual-direction gate only when:

1. The source has no robot-themed partner asset or character reference.
2. Donna, Louis, and Nigel remain the three named human seats.
3. Reduced-motion support remains present.
4. The compliance script exits successfully.
5. Browser QA confirms legible desktop and reduced-motion states.
6. Native partner delivery, persistence, and end-to-end receipts are graded separately; this visual gate does not certify them.

Run:

```bash
node cc/visual-direction-check.mjs
```

## Approval boundary

This branch is private review work only. It does not authorize merge, deployment, publishing, spend, credential changes, or customer-facing release.
