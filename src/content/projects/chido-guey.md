---
order: 3
title: Chido Güey
org: Personal
kind: project
summary: An offline-first app that teaches you to talk like a local in Mexico City, slang included.
hint: try a lesson
role: Designed + built
stack: [SwiftUI, SwiftData, CloudKit]
years: '2026'
links:
  appStore: https://apps.apple.com/us/app/chido-guey/id6761034601
  github: https://github.com/chase-jepson/chido-guey-app
highlights:
  - countTo: 1272
    label: vocab items
    lead: vocab items
  - countTo: 88
    label: lessons
    lead: lessons
  - countTo: 493
    label: real-life scenarios
  - value: iPhone, iPad + Mac
    label: progress syncs across all three
demo: chido
demoSize: full
demoCaption: >-
  Try a lesson in this web version of my app, or feed Hangman a taco.
demoSummary: >-
  Pick a topic, starting with CDMX slang, and play a short lesson: flashcards, multiple choice,
  listening and speaking. Other topics add fill-in-the-blank. Say the word into your microphone, or
  press “Pretend I said it.” In Hangman, each wrong letter takes a bite out of a taco. Two of the four games work
  here. Scenarios play only in the app. Switch between iPhone, iPad and Mac on a larger screen.
roles: [ai-devtools]
arch:
  - Bundled lessons (JSON)
  - SwiftData
  - Lesson sessions
  - FSRS review queue
  - CloudKit sync
---

## Why it matters

I live in Mexico City, and I'm learning Spanish. Textbook Spanish is polite, but it isn't how people here talk to their friends. This app teaches the slang. Even the name is slang. It means "Cool, dude."

## How it works

**Made for the metro:** lessons work offline, so you can practice underground.

**Say it out loud:** the app listens and compares your attempt.

**Missed words come back:** 80% passes a lesson, but every word you miss goes into a review queue. Hard ones return sooner.

**Three devices, one you:** progress syncs across iPhone, iPad and Mac. Two devices can create the same record, so I wrote a cleanup step that removes the extras.
