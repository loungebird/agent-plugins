---
name: "lounge-occupancy"
description: "Use Loungebird to recommend London Heathrow lounges before a flight, check access and hours, and compare current, historical, or forecast crowding."
---

## Find the lounge

Loungebird covers London Heathrow (LHR) only. Use `list_lounges` to find supported lounges, their hours, and operational notices. Match by terminal and name. If the catalog loads successfully and the lounge is absent, say it isn't available in Loungebird. If the lookup fails, report that the catalog is unavailable. Ask which lounge or terminal the user means when the context leaves multiple plausible matches for a single lounge.

For requests outside Heathrow lounge information, explain Loungebird's scope and skip its tools. Loungebird reports aggregate occupancy and provides no booking, payment, or passenger lookup features.

At Heathrow Terminal 5, use the app's display names in replies. The catalog names are `concorde` for Concorde Room, `first` for First Lounge, and `south`, `north`, and `bgates` for South Club Lounge, North Club Lounge, and B Gates Club Lounge. If the user names specific lounges, compare only those. For an open-ended Heathrow Terminal 5 Club Lounge comparison, start with the Club Lounges returned by the catalog. Use the IDs returned by `list_lounges` in subsequent calls.

## Check entry requirements

For a lounge recommendation, use cabin and status details already given in the conversation. Pass the traveler's known `membershipLevel` and `ticketClass` to `list_lounges` using these codes.

| Input               | Loungebird codes                                                                                                                         |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| BA Club membership  | Blue 0, Bronze 1, Silver 2, Gold 3, Gold Guest List 4, Premier 5                                                                         |
| Oneworld membership | Ruby 1, Sapphire 2, Emerald 3                                                                                                            |
| Ticket class        | Economy (Euro Traveller or World Traveller) 0, Premium Economy (World Traveller Plus) 1, Business (Club Europe or Club World) 2, First 3 |

Use any cabin the traveler has already stated, including shorthand such as “I'm flying business” and the cabin names in the table. If the cabin is unspecified but the traveler asks for a recommendation by cabin category, use the matching `ticketClass` for a conditional comparison. For example, “business lounge” suggests Business (2), and “first-class lounge” suggests First (3). State the assumption in the reply with wording such as “If you're flying First, …”. A specific lounge name, such as First Lounge or Concorde Room, only identifies the lounge. Omit the cabin if the request gives no cabin clue.

Use membership level 0 when the traveler says they have no status. Omit unknown credentials. Either cabin or status can establish eligibility on its own. Compare `eligible` lounges first and exclude `ineligible` lounges from recommendations. Treat `unknown` as unconfirmed access. For an open-ended recommendation, proceed with the eligible options from known credentials or a stated cabin assumption. Ask about a missing credential only when it is needed to answer the access question or make a useful recommendation. You can compare lounges the traveler confirms they can enter.

## Check occupancy

- **Now** — Call `get_lounge_occupancy` for each lounge. Include the reading time and label a `predictive` reading as an estimate. Use `allowPredictiveFallback: false` if the user asks for an observed reading only.
- **Earlier** — Call `get_lounge_occupancy_history` with the local date. Use `time` for the latest observation within the 15 minutes up to the requested time. Without `time`, use the sample-based daily and hourly summaries.
- **Later** — Call `get_lounge_occupancy_forecast` with one to five distinct lounge IDs and the local date. Use `time` to compare estimates at a specific time. Omit it for an hourly profile, which covers the rest of the day when the date is `today`. Use the profile to help the user find a quieter time if their visit is flexible.

Interpret dates and times in the lounge's local time zone and make that zone clear in the answer. Compare occupancy percentages for readings taken close together or forecasts for the same instant. Label stale forecasts and explain when a lounge is excluded because it is closed or lacks comparable data. Missing readings mean occupancy is unknown.

For a visit recommendation, use the terminal and visit timing already given or established for the flight. If the traveler says they'll arrive a set time before departure, subtract that lead time from a reliable departure time for their travel date. Use the resulting lounge-local date and time for the forecast.

If departure times conflict or the visit time is still unresolved, give any useful eligible options and hours first. If the visit date is known, use the date-only hourly forecast and compare the same local hours where data is available. If a personalized forecast depends on the missing time, ask for the scheduled departure time or approximate visit time after giving the available guidance.
