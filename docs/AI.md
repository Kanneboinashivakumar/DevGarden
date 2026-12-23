# Explore activity: optional local AI

**Explore activity** answers "what changed, and how do you know?" for a period you choose. It works fully without AI. A local model can be switched on to group records into themes and to understand questions typed in plain language.

The garden, its images and the GitHub Action never use a model.

## What works without a model

- Counts of merged pull requests, new repositories and commits in complete UTC days, with a link for each record shown
- A comparison with the period of the same length just before
- Recorded growth milestones and next targets from the garden's rules
- Editable drafts for an activity update, a profile line or resume bullets

## Turning on a local model

You need the app and [Ollama](https://ollama.com) running **on the same computer**.

```bash
ollama pull qwen2.5-coder:7b
```

In `.env.local`:

```ini
DEVGARDEN_AI=local
DEVGARDEN_MODEL=qwen2.5-coder:7b
DEVGARDEN_AI_TIMEOUT_MS=90000
```

Restart `npm run dev`, open `/demo` or `/g/<username>`, and choose **Explore activity**. Nothing is generated until you press a button.

To try the whole flow without a GitHub account, use `/demo`. Its records are synthetic and labelled as such.

### The tested model

| | |
|---|---|
| Model | `qwen2.5-coder:7b` (Ollama ID `dae161e27b0e`, 7.6B parameters, Q4_K_M) |
| Licence | Apache 2.0, as reported by `ollama show` |
| Download | 4.7 GB |
| Memory in use | about 5.1 GB |
| Tested on | Intel Core i7-1360P laptop, 16 GB RAM, no dedicated graphics card, Ollama 0.40.25 |
| Cost | No fee. It uses your own electricity and disk space. |

On that laptop a question took about 8 seconds and the slowest request 23, so **the default 15-second limit is too short without a graphics card**. Set `DEVGARDEN_AI_TIMEOUT_MS` higher, up to 120000. Results are in [EVALUATION.md](EVALUATION.md). Other models may work but haven't been measured. Check a model's licence before you use it.

### Hosted websites

`127.0.0.1` means the server, not the visitor's device. On Vercel and similar hosts there is no local model, so leave `DEVGARDEN_AI=off`. The address must be loopback: other addresses are refused. There is no cloud provider, and adding one would need consent, cost disclosure and server-only keys.

## What the model does, and what it can't do

| Step | Done by |
|---|---|
| Reading GitHub, counting, comparing, building links | Code |
| Saying whether something was added, removed, reverted or fixed | Code, from how each title starts |
| Grouping up to 20 records under at most three names | Model, then checked by code |
| Picking short phrases from the titles | Model, and they must match the title word for word |
| Choosing which of seven read-only lookups fits a question | Model, from a fixed list |
| Writing answers and drafts | Code |

**The model never writes a sentence you see.** An earlier version let it, and checked each word against the records. That accepted "Added dark mode" for a record titled "Remove dark mode". Now code checks that:

- every cited record exists. One invented citation discards the whole group.
- every phrase appears word for word in one cited title, and names a subject rather than an action. Phrases from titles that say "not" or "no longer" are refused.
- a group's name uses words found together in one cited record. A name such as "Parser fixes" needs every cited record to be a fix about the parser.
- there are no digits, links, markup or words of judgement such as "expert"

Anything that fails is dropped, and the counted facts stay. If a title's wording is unclear, code calls it an "other change" rather than guessing.

What this can't check: whether the grouping is the best one, or whether a title describes the change truthfully. Open the evidence to judge for yourself.

Some questions are declined in code before a model is called: judging a person, comparing them with others, predictions, motives, money and private data. Others are left to the model, which can miss some. Each answer shows what was looked up.

## Limits

8 KB per request, 500 characters per question, 90 days per period, 20 records, 3 generations a minute per visitor and 30 in total, one at a time. The counters live in memory, so they apply to one server process. If you run several, each has its own limits and its own queue, so put a shared limit in front of them or leave AI off. On Vercel, local AI stays off even if it is switched on.

## If something goes wrong

| You see | Meaning |
|---|---|
| Generated summaries are off | `DEVGARDEN_AI` isn't `local`, or the model name or address is invalid |
| The local model took too long | Raise `DEVGARDEN_AI_TIMEOUT_MS`, or run it once to load it |
| Didn't return a usable answer | Ollama isn't running or the model isn't pulled |
| Unknown, not zero | GitHub's search limit was reached. Wait a minute or set `GITHUB_TOKEN`. |
