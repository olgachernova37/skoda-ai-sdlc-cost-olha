# Ticket X-Ray

How much does each step of software development really cost: people's time, waiting and AI?

Ticket X-Ray is a small prototype that takes events from Jira, Git and AI tools, all tagged with the same ticket ID, and shows for each step of a ticket:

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

## Run it

It is a single static file with no build step. Open `index.html` in a browser, or deploy the folder to any static host (Vercel, GitHub Pages).

## Author

Olha Demianyk · [github.com/olgachernova37](https://github.com/olgachernova37)
