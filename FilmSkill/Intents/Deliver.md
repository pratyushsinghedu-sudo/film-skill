# Deliver

Stages 8 and 9: the final film, rendered only after the person's explicit yes, checked from start to end, and handed over with everything needed to go on.

## Ideal State

- The person saw the final checklist (`References/StageOutputs.md` § What each stage holds) and answered it with a yes to rendering the final film. The notes hold the date and their words.
- The final files hold exactly the approved cut: `FILM diff` against it shows nothing, or only repairs that the report names.
- Every final file was itself checked and reviewed from start to end (`Intents/Review.md`), after the export, not only the cut it was made from.
- Every final film has a new name that says which version it is. Nothing in the folder for final films was replaced or removed.
- The editing pack gives the film again when it is built from its timeline, and its separate sound tracks add up to the finished mix.
- The notes would let a stranger rebuild and continue the film, and name everything that is still open.
- The person knows which file to post where, what changed since the cut they approved, what nobody has watched or heard, and what is still needed before it is published: consent, licences, the terms of a voice tool.
- `FILM originals check` passes.

## Anti-criteria

- Never renders a final film on praise alone, silence, a question, or a yes to something else.
- Never uploads, posts or shares the film along the way. Posting is a separate request.
- Never overwrites or deletes an earlier final film, not even a faulty one. It is reported, and the person decides.
- Never hands over a file whose checks found a problem.
- Never says the pack opens in an editing program that nobody opened it in.

## Evals

- compiled: with the skill Assay installed, it checks every output against the two lists above. Without it, both lists are read line by line before the report.
- library: video

## Inputs

- The approved cut with its `plan.json`, shot files, finished mix and separate tracks.
- Which copies the person needs: only those are made. Other shapes only if they were planned.

## Safety gates

- **Rendering.** The checklist ends with one question: may this be rendered as the final film? A yes, "ok" or "go ahead" in answer to it opens this gate, also when another request follows in the same message.
- **Posting.** Only on a request of its own, once the final film exists, that names the place, the file and the words to go with it. Without a skill for it, the person gets the file and the steps.
- **Disk space** is checked before the render. An export that stops half way leaves nothing behind, but it costs the time.

## Tool contract

```bash
FILM export "<plan.json>" --to "<film>/final export/<title>.mp4" --as master
FILM check "<final file>" --plan "<plan.json>"
FILM diff "<approved cut>" "<final file>" --plan "<plan.json>"
FILM stems "<finished mix>" "<track>" "<track>" "<track>"
FILM pack "<plan.json>" --to "<film>/working/08_editing_pack/<title>" --film "<final file>"
FILM originals check --list "<film>/working/originals.json"
```

### Intent-to-Flag Mapping

| The person says | Flag | Effect |
|---|---|---|
| "render the final", "best quality" | `export … --as master` | near lossless, plays on ordinary computers |
| "for our website", "small", "to send" | `export … --as web` | a final film in a small file. Ask for the page's size limit, and compare it with `diff … --limit 24` |
| "for YouTube", "4K" | `export … --as 4k` | the same film enlarged, so that a platform compresses it less. Only for films smaller than 4K |
| "something to look at" | `export … --as review` | a review copy, never a final |
| "I want to edit it myself" | `pack … --film <final file>` | shots, sound tracks and a timeline |

## Output format

A message that opens with the finished files and where each one belongs, then what changed since the approved cut, the results of the review with its scores, what is still unproven, and what is needed before publishing. It asks at most one question.

## References

- `References/StageOutputs.md`: the final checklist, the notes, the report.
- `Intents/Review.md`: the review of the exported file.
- `References/OtherSkills.md`: posting, only when the person asks for it.
