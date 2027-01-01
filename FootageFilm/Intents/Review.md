# Review

An honest judgement of one exact file, a review copy or an exported film: what was measured, what fresh eyes found, what is worth repairing.

## Ideal State

- The measured checks ran first on this exact file, and their numbers are in the report.
- The whole film was looked at from the first to the last picture on sheets, and every line of lettering and every graphic at full size.
- Someone who did not make the film looked at it with fresh eyes, knowing the brief, what is accepted already, and that taste is the person's business.
- Every finding has a time, what is wrong, the evidence, and how bad it is. A second look tried to disprove each one, and the report says which were real.
- Real faults that can be repaired without changing the approved design are repaired. Faults that touch the design are put to the person. The rest is listed with the reason it stays.
- After a repair, `FILM diff` shows only the repaired places, and those were looked at again in the new file.
- A score says who gave it, for which part, and whether it was given before or after the repairs. When the person set a target, the report says whether it was reached.

## Anti-criteria

- Never reviews by rewriting: no new ideas, no other taste, no change to what was approved.
- Never gives a score to a version nobody looked at.
- Never says that nobody will notice something, unless somebody watched it play.
- Never trusts a new measurement before it was tried on a before and an after that were looked at.
- Never sends more reviewers than the film is worth without telling the person the cost first.

## Evals

- compiled: with the skill Assay installed, it checks every output against the two lists above. Without it, both lists are read line by line before the report.

## Inputs

- The exact file, its `plan.json`, the brief with its secrets and spellings, and the list of what is already accepted.

## Safety gates

- Reviewers read and look only. They change nothing, upload nothing, and do not say who a person in the film is.

## Tool contract

```bash
FILM check "<film file>" --plan "<plan.json>"
FILM sheet "<film file>" --to "<folder>" --every 4
FILM sheet "<film file>" --to "<folder>" --at 3.2,17.8,41.0
FILM diff "<before>" "<after>" --plan "<plan.json>"
```

- `check` exits with 1 when something has to be repaired. What it lists as still, black, silent or worth a look is for a person or a reviewer to judge.
- With Assay installed, its shared `video` checks run on the file as well.

## Output format

| Time | What | Evidence | Verdict |
|---|---|---|---|
| 21.4 s | what is wrong, in one sentence | the pictures or numbers that show it | repaired, for the person to decide, or left with the reason |

Below the table: the numbers of the checks, the scores with who gave them, and what nobody has watched, heard or opened.

## References

- `References/OtherSkills.md`: ArtDirection, Assay, earshot and what to do without them.
- `References/Craft.md` § Checks.
