# User Guide — Recursion Tutor

An AI tutor that helps students understand recursion — and a research platform that compares how different AI
teaching styles affect learning. This guide covers how to use the app. For installation and deployment, see
`README.md` and `DEPLOYMENT.md`.

## 1. Who's who

### People (account roles)

| Role | Who they are | What they can do |
|---|---|---|
| **Student** | Anyone who signs up. Students are the main users of the app. | Use the student app at `/learn`: chat with the tutor, listen to answers, read or listen to lessons, take practice quizzes, track progress. Students can't see any research data. |
| **Researcher** | A student account promoted by an admin. | Everything in the research workspace: create and run experiments, view results and analytics, assign teacher reviews, export reports, edit question explanations. Researchers can also open the student app. |
| **Teacher** | A promoted account, usually a faculty member helping validate the AI judge. | Read the research workspace. If linked as a teacher reviewer, score conversations blindly at `/teacher-validation/review`. |
| **Viewer** | A promoted read-only account. | View dashboards, analytics and reports; can't create or run experiments. |
| **Admin** | Platform administrator. | Everything above, plus **Settings**: see which AI providers are configured, turn models on or off, and change anyone's role (except their own). |

### The three AI tutors (teaching styles)

All three know the same material and use the same AI model in a comparison; only *how they teach* differs. Students
see the friendly name; researchers see the strategy name.

| Student sees | Strategy | How it teaches |
|---|---|---|
| **Adapt to me** (recommended) | Hybrid Adaptive | Starts by asking guiding questions. If you get stuck on the same step twice, it explains that step directly, checks you understood, then goes back to asking questions. |
| **Guide me** | Socratic | Never just hands you the answer. Helps you discover it with questions and hints that get more specific when you're stuck. |
| **Explain it** | Direct-Answer | Gives clear, complete explanations straight away, with worked Python examples and step-by-step traces. |

### The three simulated students (research only)

AI "students" that talk to the tutors automatically during experiments, so teaching styles can be compared without
real students. They are never mixed up with real student accounts.

| Simulated student | Behaviour |
|---|---|
| **Beginner** | Knows little, confuses the base case with the recursive case, loses track in long traces, and gives up easily ("can you just tell me the answer?"). |
| **Intermediate** | Mostly right, can trace simple recursion, makes small mistakes on harder topics like the call stack. |
| **Misconception-holder** | Firmly believes something wrong — for example that "the base case runs first" — and argues until given a convincing explanation. |

### Who checks the teaching

- **The LLM judge** — an independent AI grader that scores every research conversation from 1 to 5 on correctness,
  clarity, hint quality, encouraging the student to think, and giving answers away. It only sees the transcript, so a
  tutor can't influence its own grade.
- **Teacher reviewers** — real teachers who score a sample of the same conversations without being told which tutor
  wrote them. Comparing their scores with the judge's shows whether the automatic scores can be trusted.

## 2. For students

### Getting started

Go to the app and choose **Create a free student account** (or `/register`). After signing up you land on **Home**.
On a phone, the menu is a bar along the bottom of the screen; on a computer it's on the left.

### Home

- **Today's goal** — a progress bar toward your daily number of questions (5 by default), with **Practice now**.
- **Streak** — how many days in a row you've learned. It still counts yesterday's streak until you've been active
  today, so it won't look broken first thing in the morning.
- **Quick actions** — Ask the tutor, Continue chatting (your last chat), Take a quiz, Explore topics.
- **Correct answers this week** and your **next achievement** to unlock.

### Chatting with the tutor

1. Open **Chat**. For a new chat, pick a teaching style — **Adapt to me**, **Guide me** or **Explain it** — or keep
   your default (set in Settings).
2. Type a question and press **Enter** (Shift+Enter for a new line), or tap a starter question such as
   *"Walk me through factorial(4) on the call stack"*.
3. Every chat is saved. Your past chats are listed on the left (on a phone, tap the history icon); to delete one,
   use the bin icon and confirm.

Under every tutor reply:
- **Listen** — hear a short 2–3 sentence summary of the reply, with any code described in words.
- **Read it all** — hear the whole reply (code itself is skipped and announced as "shown on screen").
- **Copy** — copy the reply. Code blocks have their own **Copy** button.

If you're using **Adapt to me** and get stuck twice, you'll see a note that the tutor *switched to a direct
explanation* to help you past that step.

**Talk instead of typing:** tap the microphone (**Speak your message**), speak, and your words appear in the box —
check them, then send. Voice typing works in Chrome and Edge; the button is hidden in browsers that don't support it.

AI tutors can make mistakes — check important answers.

### Topics

**Topics** has 20 short lessons, in order, from "Introduction to Recursion" to "Space Complexity of Recursive
Algorithms".
- Press **Listen** on any lesson card for a quick spoken summary.
- Inside a lesson: **Listen to summary**, **Listen to full lesson**, a Python example, a step-by-step trace, common
  mistakes, and **Try it yourself** exercises with hidden hints.
- **Ask the tutor about this** starts a chat about that lesson, with the lesson's notes given to the tutor.

### Practice quiz

1. Open **Quiz** and choose **Quick** (5 questions), **Standard** (10) or **Full concept test** (all 20). You can pick
   one topic or keep "All topics".
2. For each question, pick an answer and press **Submit answer**. Shortcut keys: **1–4** (or A–D) to choose,
   **Enter** to submit and move on. **Read question aloud** reads the question and all four options.
3. You find out straight away whether you were right, with an encouraging message and an explanation —
   **Listen to explanation** reads it aloud. Get several right in a row and you'll see your streak.
4. At the end you see your score, how you did per topic, and a review of every answer (**Why?** shows the
   explanation). **Ask the tutor about what I missed** opens a chat about the questions you got wrong.

Mistakes don't count against you — they're part of learning. Unfinished quizzes can be resumed from the Quiz page.

### My progress

- **Day streak**, **Correct answers**, **Accuracy** and **Quizzes completed** (with your best score).
- **Today's goal** progress.
- Charts: **Correct answers — last 14 days**, **Quiz scores** for each finished quiz, and **Accuracy by topic**
  (aim for 80% to master a topic). Topics you haven't tried are listed under **Not tried yet** — click one to practise
  it. A topic you haven't tried shows as "not tried", never as 0%.
- **Achievements** — 10 badges, each with a progress bar until earned:

| Badge | How to earn it |
|---|---|
| First steps | Complete your first practice quiz |
| Getting it | Answer 10 questions correctly |
| Recursion regular | Answer 50 questions correctly |
| Hot streak | Get 5 answers right in a row |
| Perfect score | Score 100% on a quiz of 5 or more questions |
| Building a habit | Learn 3 days in a row |
| Week-long learner | Learn 7 days in a row |
| Curious mind | Ask the tutor 10 questions |
| Topic master | Reach 80% accuracy in a topic (at least 5 answers) |
| All-rounder | Answer questions from every topic |

### Settings — voice and accessibility

Open **Settings** and press **Save settings** when done.
- **Read tutor replies aloud automatically** — every new reply (and quiz feedback) is spoken without pressing Listen.
- **What to read aloud** — **Short summary** or **Whole reply**.
- **Speaking speed** — from 0.5× to 2×.
- **Voice** — choose any voice your device has. **Test voice** previews your current choices before saving.
- **Text size** — Normal, Large or Extra large (up to 125%), for the whole student app.
- **Daily goal** and your **default teaching style** for new chats.
- **Password** — change your password. This signs you out on your other devices.

There is a daily limit on tutor messages (normally 50). Lessons and quizzes stay open after you reach it.

The app also works with a keyboard alone and with screen readers: new tutor replies are announced, every chart has a
readable data table behind it, a "Skip to content" link appears on the first Tab press, and charts don't animate.
Dark mode is the sun/moon button at the top.

## 3. For researchers

### Running an experiment

1. **Experiments → New experiment.** Give it a name and a research project.
2. Choose the **tutor strategies**, **simulated student profiles**, **models**, and a **judge model**. The seeded
   **MOCK** model needs no API key and is the safe choice for a trial run.
3. **Protocol:**
   - **Per question (proposal design)** — for each concept-test item, the simulated student answers it, talks to the
     tutor about it, then answers it again. One conversation per item.
   - **Whole test** — the full 20-question pretest, one tutoring conversation, the full posttest.
4. Set **Concept-test items** (per-question only), **Repetitions per combination**, maximum conversation turn-pairs
   and temperature. The form shows exactly how many runs (= conversations) this creates. The proposal's full study —
   3 tutors × 3 students × 3 models × 20 items × 3 repetitions — is **1,620 conversations**.
5. **Create experiment**, then **Expand into runs** (allowed once per experiment), then **Run experiment**. The page
   shows live counts of completed, failed, pending and running runs, and lists the first 300 runs; failed runs can be
   retried one by one.

### Starter experiments: improving the tutor

The project **Improving tutor performance** holds four small draft experiments. Each changes one thing from the baseline:

| Experiment | What changes | Runs |
|---|---|---|
| 1. Baseline | Nothing: Hybrid tutor, 3 exchanges, temperature 0.7 | 6 |
| 2. Longer conversations | 6 exchanges | 6 |
| 3. More focused answers | Temperature 0.2 | 6 |
| 4. Other teaching styles | Socratic and Direct-Answer tutors | 12 |

Open each one, click **Expand into runs**, then **Run experiment**. Compare **Learning gain** and **Teaching quality** in
the Experiments list. **⚠ mock data** means the numbers are placeholders. The samples are small, so treat a difference as
a hint, then repeat the promising change with more questions and repetitions. Drafts use the first provider with an API
key; after adding a key, restart the app *before* expanding them.

If a run shows **⚠ mock fallback** next to its model, that provider's API key isn't configured: the run actually used
the MOCK provider and is **not** real research data.

### Reading the results

- **Dashboard** — totals, averages, tutor and model comparisons, recent experiments.
- **Analytics** — starts with the headline question: *does the Hybrid tutor help students as much as the
  Direct-Answer tutor without giving answers away?* (learning improvement and answer leakage side by side), followed by
  comparisons by tutor, simulated student and model, with charts, Welch's t-test and Cohen's d. Everything there is
  labeled **exploratory**.
- **Conversation Explorer** — every transcript with its judge score. Its **How scoring works** link opens the LLM
  judge's rubric and recent evaluations.
- **Student Performance** — results for the *real* students using the student app: accuracy, quizzes, activity, weakest
  topics, and a page per student. Admins, researchers and teachers can open it; viewers can't. It shows how many
  questions a student asked the tutor, never what they wrote.
- **Student App** in the sidebar opens the student experience, to see what students see.

### Teacher validation

1. In **Teacher Validation**, add a teacher reviewer and link them to their platform account's email.
2. **Assign** a number of conversations; they're picked at random from completed ones.
3. The teacher signs in and opens `/teacher-validation/review`, scoring one anonymised transcript at a time (they
   never see which tutor, model or simulated student produced it).
4. **Agreement statistics** show how well teachers agree with each other and with the judge (weighted Cohen's kappa).
   A dash means there isn't enough overlapping data yet — that's deliberate, not an error.

### Reports

**Reports** lists experiments with **CSV**, **JSON** and **Print report**. The print page is laid out for paper — use
your browser's Print → Save as PDF.

### The concept test

The 20 questions live in **Assessment Bank**, where researchers can edit each explanation. Correct answers are spread
evenly — five each at A, B, C and D — so nobody can score by always picking the same letter. (The bank is version 2
since that fix.) The questions have not yet been reviewed by faculty and should not be described as
"faculty-validated" until they are.

## 4. For admins

### Users and roles

Everyone who signs up starts as a **Student**. In **Settings → Users & roles**, change a person's role — for example
make your co-researchers **Researcher** and your faculty reviewers **Teacher**. The change applies on their next page
load; they don't need to sign in again. You can't change your own role.

### Sign-up code and daily AI limit

Set `SIGNUP_CODE` in the server's environment so that only people with the code can register, and change it to stop new
sign-ups. `STUDENT_DAILY_AI_LIMIT` sets how many tutor messages each student can send per day. Restart after changing
either. Everyone can change their own password in **Settings**; the shared demo accounts can't.

### Connecting real AI models

Everything works without keys on the MOCK model, but research results need real models. Add keys to `.env` and
restart the app:

```
OPENAI_API_KEY="..."
GOOGLE_GEMINI_API_KEY="..."
GROQ_API_KEY="..."
```

With `OPENAI_API_KEY` set, the student app also uses higher-quality **server voice** (OpenAI text-to-speech; choose
it with `OPENAI_TTS_MODEL` and `OPENAI_TTS_VOICE`). Without it, students hear their browser's built-in voice, and
spoken summaries are made by a simple fallback (the first few sentences) instead of the AI.

**Settings** shows which providers are configured (never the keys themselves) and lets admins turn individual models
on or off.

### The small "N" badge

When the app is run with `npm run dev`, Next.js shows a small round "N" badge in a corner. It's a developer tool, not
part of the app: it never appears in the production build or Docker image. Hide it from its own menu (Preferences) if
it's in the way.
