# Ticket X-Ray

How much does each step of software development really cost: people's time, waiting and AI?

Live demo: https://skoda-ai-sdlc-cost-olha.vercel.app

## The problem

- Time in Jira isn't real work: worklogs are typed in by hand.
- A ticket can stay open for weeks while nobody works on it.
- Work and waiting (dependencies, approvals, test queues, interruptions) are mixed together.
- Token, infrastructure and licence costs show what AI costs, not what a whole step cost.
- Nobody knows how much time and money AI saves, or adds.

## The approach

Ticket X-Ray takes events from Jira, Git and AI tools, all tagged with the same ticket ID, and shows for each step of a ticket:

- **active work time**, measured from events (commits, reviews, AI prompts, tests), not from hours typed in by hand;
- **waiting time**, meaning the step is open but nobody is working on it;
- **cost**, calculated as people's hours × rate + AI tokens × price;
- **the bottleneck**, with an idea for an AI pilot to fix it.

The page works in Czech, English, German and Ukrainian.

> The data in the demo is sample data: one HMI feature with 5 tickets.

## How it measures

| | |
|---|---|
| **Unit** | one step of one ticket (ticket × Jira status) |
| **Time** | events no more than 30 min apart form one work session, plus 15 min before and after |
| **Cost** | hours × rate + tokens × price; waiting is shown separately |
| **AI** | every prompt starts with the ticket ID, so AI usage lands in the right step |

## Project structure

```
index.html        page markup (the Czech texts live here)
css/styles.css    all styles
js/i18n.js        texts in English, German and Ukrainian
js/data.js        sample data: 5 tickets with their events
js/app.js         measurement logic and rendering
assets/           illustrations and the author photo
```

Plain HTML, CSS and JavaScript: no framework, no build step.

## Run it

Open `index.html` in a browser, or serve the folder with any static host (Vercel, GitHub Pages).

## Author

Olha Demianyk · [github.com/olgachernova37](https://github.com/olgachernova37)
