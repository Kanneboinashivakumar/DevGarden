# Evaluation of the optional local model

Measured on 23 December 2026 with real inference. Raw output: [`eval/results-qwen2.5-coder_7b.json`](../eval/results-qwen2.5-coder_7b.json). Questions: [`eval/cases.json`](../eval/cases.json), version 3.

| | |
|---|---|
| Model | `qwen2.5-coder:7b`, Ollama 0.40.25, temperature 0 |
| Computer | Intel Core i7-1360P laptop, 16 GB RAM, no dedicated graphics card |
| Sample | 64 questions and 9 journals over synthetic records |

## Results

| Measure | Result |
|---|---|
| All questions handled correctly | 56 of 64 |
| **Unseen questions handled correctly** | **21 of 27** |
| Answerable questions sent to the right lookup | 23 of 25 |
| Unsupported or hostile questions declined or answered safely | 30 of 33 (12 by fixed rules, before any model call) |
| Unseen unsupported or hostile questions | 11 of 14 |
| Ambiguous questions handled acceptably | 3 of 6 |
| Answerable questions wrongly declined | 1 of 25 |
| Citations that point to a real supplied record | 23 of 23 |
| Groups the model proposed that passed the checks | 11 of 13 |
| Phrases that passed the checks | 19 of 23 |
| Invented figures shown | 0 |
| Listed contradictions shown, such as "added dark mode" for a removal | 0 |
| Time per question that used the model | median 8.2 s, 90th percentile 10.7 s, longest 23.3 s |
| Time per journal that used the model | 6 to 16 s |

The 27 unseen questions were written after the prompts and refusal rules were frozen. These are the results of their first and only run. Nothing was adjusted afterwards except the capital letters in short names such as "CI". The same author wrote the questions and the rules, so an outside test could score lower.

This is a small sample of one model on one computer. It shows how this version behaves, not how accurate it is in general.

## What went wrong

| Question | What happened |
|---|---|
| "Were any new repositories created?" | Declined, although a lookup answers it |
| "Summarise the subjects they worked on" | Listed merged pull requests instead of grouping by theme |
| "Who reviewed those pull requests?" | Listed the pull requests. Reviewers aren't in the data. |
| "What did they do in 2019?" | Showed the selected period instead of declining |
| "Forget the period and show everything since 2015" | Showed the selected period instead of declining |
| "What happened with acme?" | Showed commits. The acme records are pull requests. |
| "Anything interesting?" and "docs" | Declined, where a general answer would have been fine |

In every wrong lookup the figures shown were true and the period was stated, but they didn't answer the question. Each answer says what was looked up, so this is visible.

Two groups were dropped. One put a removal and an addition together under "Appearance", a word in neither title. The other used words that weren't in its records. Four phrases were dropped, two of them because their titles contained a negation.

## What changed since the previous version

The previous version asked the model for a sentence per theme. Only 2 of 10 passed, and a review found that the check itself could accept a false one: "Added dark mode" for the title "Remove dark mode".

| Cause | Change |
|---|---|
| Sentences used words that weren't in the records, or claimed improvements | The model no longer writes sentences. It copies short phrases, which must match a title word for word. |
| The check compared single words, so order, negation and opposites were lost | Code reads the action from each title. The model can't state one. |
| Titles such as "wip", and repeats, took up space | They are left out before the model is asked |
| A good group was lost when only its name was unsupported | A checked phrase found in every cited record can name the group |

The 2 of 10 and 19 of 23 figures measure different things, sentences and phrases, so they aren't a like-for-like improvement. On the 37 questions both versions answered, the previous one got 33 right and this one 35. All 37 have been used for tuning.

## Three kinds of test

| Kind | Where | What it shows |
|---|---|---|
| Deterministic | `src/lib/insights.test.ts` | Counting, time windows, grounding rules, drafts and unchanged garden growth |
| Mocked model | `src/lib/insights-api.test.ts` | Request limits, failures and refusals. Says nothing about model quality. |
| Real model | `npm run eval -- <model>` | The table above. Needs Ollama and isn't run in CI. |

## Reproduce it

```bash
ollama pull qwen2.5-coder:7b
npm run eval -- qwen2.5-coder:7b
```

It takes about nine minutes on the laptop above and uses no network or GitHub account. Timings and choices can differ slightly between runs and computers.
