# Privacy

DevGarden reads public GitHub data. There is no login, no analytics and no tracking, and nothing is sold or shared.

## What is read

- Public profile, public repositories, public pull requests and commit titles
- The public contribution graph. GitHub lets people include private contributions in that graph as **anonymous daily counts**. The garden uses those totals for active days and streaks. **Explore activity never does**, because they can't be tied to a public record.

## What is stored

| Where | What | How to clear it |
|---|---|---|
| Your profile repository (Action) | `devgarden/garden.json` and images | Delete the `devgarden/` folder and the workflow. Earlier versions stay in git history. |
| The website's server | `.data/gardens/<login>.json`: the public data above, growth milestones and daily level snapshots | Delete the file and restart. On hosts with read-only disks it is only in memory. |
| Server memory | Public records for a period, for up to 10 minutes, and the 500 most recently opened gardens | Restart |
| Your browser | Theme and day/night choice | Clear site data |

## Questions and generated text

- They exist only in the open page. Closing the panel or changing the period or profile clears them.
- They are never written to disk, cached or logged by DevGarden.
- With local AI on, public titles, repository names and your question go to the Ollama server on the computer running the app, and nowhere else. Ollama has its own logging settings.
- Email addresses in titles are removed before titles are shown or sent to the model. Commit descriptions and code are never used.

Nothing is posted or published for you.

## About other people's profiles

Anyone can view a garden for any public account, as they can on GitHub. DevGarden doesn't rate people. To have a cached garden removed from a hosted copy, contact whoever runs that copy.
