# Step: recall-bot

Give them a Recall bot that brings their own notes back to them, as messages in its chat, in the ways they pick.

**Condition:** skip it if `hylo_bot_list` already shows a bot named Recall.

## Do

1. In one sentence, say it brings their notes back to them on its own, and ask which of these they want. Offer them as multi-pick `choices`, one `- [ ] <name> — <when, what>` each, in this order:
   - **Weekly review**: every Monday morning, what they recorded that week, with useful connections to earlier material.
   - **Look back**: every afternoon, a random walk through notes, knowledge, and short entries from their history.

   If the vault goes back years, say so above the choices; Look back is the one that uses that.
2. On their answer:
   - **None, or not now:** skip the step.
   - **One or more:** build it with the `hylo-bots` skill's create workflow, with these decided already, so skip its questions and its plan card (their pick was the go-ahead):
     - A bot of its own named Recall, with a one-line description naming what they picked, and this system prompt, word for word:

        ```
        You bring back useful or interesting material from the user's notes. Your reply is the message they read in your chat:
        - Start with the content. No preamble, no account of what you looked up or how, no closing offer.
        - Let original passages carry reviews, with dates and source links; add only brief introductions or connections, not rewritten summaries.
        - Attribute views to their author; check the original context before describing a change or contradiction.
        - Link every note and knowledge unit you lean on.
        - Never save notes or files; the reply is the only output.
        - Write in the language set in /_memory/_preferences.md.
        ```
     - The built-in `hylo-recall` skill turned on for it with `hylo_skills_enable`; it's added already, so no `hylo_skills_add`.
     - One trigger per pick, named as in the choices, with its prompt word for word:
       - **Weekly review**: schedule `weekly mon 09:05` (after the main bot's daily memory update).

          ```
          Use the hylo-recall skill to review everything the user wrote this past week.
          ```
       - **Look back**: schedule `daily 15:00`.

          ```
          Use the hylo-recall skill to bring back a few worthwhile passages the user may have forgotten from across their history, avoiding recent repeats. Let the original words lead, with source links and only brief introductions.
          ```
     - Run one scheduled trigger once now, so they see what it brings: Look back if they picked it and have notes older than 90 days (`hylo_list {"end": "<the date 90 days ago>", "limit": 1}`), else Weekly review if they picked it and wrote or changed notes in the past week (`hylo_list {"latest": 7, "limit": 1}`), else none.

     End with its receipt: what arrives when.

If a call fails, the receipt says what didn't get set up; add that they can finish it by asking you or in Settings → Bots, then go on.

## Record

`- [x] recall-bot — <picks>`, or `- [-] recall-bot — skipped: <reason>`.
