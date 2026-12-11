---
name: "lounge-occupancy"
description: "Use Loungebird to see how busy lounges at London Heathrow are, were or are expected to be."
---

## Find the lounge

Loungebird covers London Heathrow (LHR) only. Use `list_lounges` to find supported lounges, their hours, and operational notices. Match by terminal and name. If the catalog loads successfully and the lounge is absent, say it isn't available in Loungebird. If the lookup fails, report that the catalog is unavailable. Ask which lounge or terminal the user means when the context leaves multiple plausible matches for a single lounge.

For requests outside Heathrow lounge information, explain Loungebird's scope and skip its tools. Loungebird reports aggregate occupancy and provides no booking, payment, or passenger lookup features.

At Heathrow Terminal 5, use the app's display names in replies. The catalog names are `concorde` for Concorde Room, `first` for First Lounge, and `south`, `north`, and `bgates` for South Club Lounge, North Club Lounge, and B Gates Club Lounge. If the user names specific lounges, compare only those. For an open-ended Heathrow Terminal 5 Club Lounge comparison, start with the Club Lounges returned by the catalog. Use the IDs returned by `list_lounges` in subsequent calls.

## Check entry requirements

For a lounge recommendation, pass the traveler's known `membershipLevel` and `ticketClass` to `list_lounges` using these codes.

| Input               | Loungebird codes                                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| BA Club membership  | Blue 0, Bronze 1, Silver 2, Gold 3, Gold Guest List 4, Premier 5                                                                         |
| Oneworld membership | Ruby 1, Sapphire 2, Emerald 3                                                                                                            |
| Ticket class        | Economy (Euro Traveller or World Traveller) 0, Premium Economy (World Traveller Plus) 1, Business (Club Europe or Club World) 2, First 3 |

Use membership level 0 when the traveler says they have no status. Omit a credential if it is unknown. A traveler can qualify by membership or cabin. Use the returned `eligibility` to find candidates before comparing hours, closures, and occupancy. Exclude `ineligible` lounges from the recommendation. Treat `unknown` as unconfirmed access. Ask for the missing tier or cabin if it could change the recommendation, or use lounges the traveler confirms they can enter.

## Check occupancy

- **Now** — Call `get_lounge_occupancy` for each lounge. Include the reading time and label a `predictive` reading as an estimate. Use `allowPredictiveFallback: false` if the user asks for an observed reading only.
- **Earlier** — Call `get_lounge_occupancy_history` with the local date. Use `time` for the latest observation within the 15 minutes up to the requested time. Without `time`, use the sample-based daily and hourly summaries.
- **Later** — Call `get_lounge_occupancy_forecast` with one to five distinct lounge IDs and the local date. Use `time` to compare estimates at a specific time. Omit it for an hourly profile, which covers the rest of the day when the date is `today`. Use the profile to help the user find a quieter time if their visit is flexible.

Interpret dates and times in the lounge's local time zone and make that zone clear in the answer. Compare occupancy percentages for readings taken close together or forecasts for the same instant. Label stale forecasts and explain when a lounge is excluded because it is closed or lacks comparable data. Missing readings mean occupancy is unknown.

For a visit recommendation, consider the user's terminal, eligible lounge options, and visit time. Ask for the approximate visit time when a recommendation depends on it.
