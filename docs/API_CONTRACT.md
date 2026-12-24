# QuizArena — Frontend / Backend API Contract

**Version:** 1.3 — Target implementation specification  
**Maintainer:** Younes-RG (Frontend)  
**Integration branch:** `develop`  
**Scope:** Project 8, Software Engineering 2026

This document defines how the frontend and backend will communicate. Both teams will implement the same contract. Mock and Live modes will follow identical public interfaces and business rules. This is a target specification, not a claim that every endpoint is already implemented or that the team has formally approved it.

## 1. General conventions

- Local base URL: `http://localhost:8000`. Business endpoints use `/api/v1`; `/health` is outside this prefix.
- Requests and responses use UTF-8 JSON and `Content-Type: application/json`, except empty responses. Protected requests include `Authorization: Bearer <token>`.
- HTTP business DTOs use camelCase. Python and SQL use snake_case. Existing compatibility exceptions are `token_type`, `quiz_id` (leaderboard query), and the health response fields. Pydantic aliases handle the conversion; pages do not convert wire fields.
- IDs are UUID strings; timestamps are ISO 8601 UTC; durations are integer seconds. Scores are JSON numbers, calculated with decimal arithmetic and rounded half-up to two decimal places at the final calculation.
- Optional descriptions, categories and image URLs use `null` when absent. PATCH omission means unchanged; explicit null clears nullable fields only. Unknown or invalid fields are rejected on write requests.
- Example IDs below are symbolic placeholders for valid UUIDs. FastAPI `/docs` and `/openapi.json` will reflect this contract.

## 2. Endpoint inventory

All paths except `/health` are relative to `/api/v1`. T = teacher; S = student; A = authenticated. Ownership applies to private resources.

| Method | Path | Access | Success |
|---|---|---|---|
| GET | `/health` | Public | 200 |
| POST | `/auth/register` | Public | 201 |
| POST | `/auth/login` | Public | 200 |
| GET | `/auth/me` | A | 200 |
| GET | `/quizzes` | A | 200 |
| GET | `/quizzes/{quizId}` | A, subject to visibility | 200 |
| POST | `/quizzes` | T | 201 |
| PATCH | `/quizzes/{quizId}` | Owner T | 200 |
| DELETE | `/quizzes/{quizId}` | Owner T | 204 |
| GET | `/quizzes/{quizId}/questions` | Owner T | 200 |
| POST | `/quizzes/{quizId}/questions` | Owner T | 201 |
| PATCH | `/quizzes/{quizId}/questions/{questionId}` | Owner T | 200 |
| DELETE | `/quizzes/{quizId}/questions/{questionId}` | Owner T | 204 |
| POST | `/quizzes/import` | T | 200 |
| POST | `/integrations/opentdb/import` | T | 200 |
| POST | `/quizzes/{quizId}/attempts` | S | 201 |
| GET | `/attempts/{attemptId}` | Owner S | 200 |
| POST | `/attempts/{attemptId}/submit` | Owner S | 200 |
| GET | `/attempts/{attemptId}/result` | Owner S | 200 |
| GET | `/leaderboard?quiz_id={quizId}` | Public | 200 |

## 3. Authentication and authorization

### POST /auth/register

Student request:
```json
{"fullName":"Ahmed Benali","email":"ahmed@example.com","password":"<password>","role":"student"}
```
Teacher request:
```json
{"fullName":"Amine Benali","email":"amine@example.com","password":"<password>","role":"teacher","invitationCode":"<invitation-code>"}
```
Response 201:
```json
{"id":"user-id","fullName":"Amine Benali","email":"amine@example.com","role":"teacher"}
```

Both roles can register. Validate a trimmed name of 2–100 characters, valid normalized email, password of 8–128 characters (without trimming), and role student or teacher. Email uniqueness is enforced in the database. Passwords are hashed using Argon2id. Confirmation is frontend-only. Student registration omits invitationCode; teacher registration requires it. The backend grants teacher privileges only after validating an unused, unexpired invitation. Generate high-entropy individual codes through a restricted backend management command; store only hashes, expiration and consumption metadata. Account creation and invitation consumption occur atomically with concurrency protection. Invalid, expired or consumed codes return 403 INVALID_INVITATION_CODE; duplicate email returns 409 EMAIL_ALREADY_EXISTS; invalid fields return 422; rate-limited requests return 429 TOO_MANY_REQUESTS. Never log passwords or invitation codes. No public invitation creation endpoint or administrator UI is required. Successful registration redirects to login; no JWT is returned. Mock mode simulates these rules with distinct accounts and development-only invitations; production builds exclude these fixtures.

### POST /auth/login

Request:
```json
{"email":"prof.demo@quizarena.edu","password":"<password>"}
```
Response 200:
```json
{"accessToken":"<jwt>","token_type":"bearer","user":{"id":"user-id","email":"prof.demo@quizarena.edu","fullName":"Demo Teacher","role":"teacher"}}
```

Roles are `teacher` and `student`. The backend verifies password hashes and issues HS256 JWTs containing `sub` and `exp`. Invalid credentials return 401; invalid inputs return 422. Password hashes are never returned. The backend enforces role and ownership checks on every protected operation.

### GET /auth/me

Returns the same user object without an envelope. The frontend validates its stored session on startup in Live mode. A protected-route 401 clears the session and requests login; 403 displays access denied without logging out. Network failure does not silently authenticate the user. Logout clears the local session; it does not revoke an issued JWT. No refresh token is required for the MVP. Public student registration and invitation-based teacher registration are required. Demo users are seeded by the backend.

## 4. Quiz and question management

### GET /quizzes and GET /quizzes/{quizId}

The list returns an array; detail returns one object. Students see published quizzes and closed quizzes for which they have an attempt; teachers see their own quizzes in all states. Neither response includes answer keys.

```json
{"id":"quiz-id","title":"Python Basics","description":"Introduction","category":"Software Engineering","durationSeconds":180,"questionCount":4,"totalPoints":10,"isPublished":true,"status":"published","createdBy":"Demo Teacher","createdById":"teacher-id","coverImageUrl":null,"createdAt":"2026-12-23T12:00:00Z"}
```

`questionCount` and `totalPoints` describe the entire question pool. The attempt result reports the actual selected maximum. Owner-only detail additionally includes `scoring` and `selection` as defined below.

### POST /quizzes

```json
{
  "title":"Python Basics","description":"Introduction","category":"Software Engineering",
  "durationSeconds":180,"coverImageUrl":null,"isPublished":false,"status":"draft",
  "scoring":{"wrongAnswerPenalty":0.5},
  "selection":{"mode":"byDifficulty","easy":1,"medium":0,"hard":0},
  "questions":[{"prompt":"Which keyword defines a function?","options":["def","class","for","return"],"correctIndex":0,"weight":2,"difficulty":"easy","imageUrl":null}]
}
```

Returns 201 with QuizSummary. The quiz, questions and options are created atomically. Ownership comes from the JWT. New quizzes default to drafts; empty question pools are permitted for drafts only. Default penalty is 0; default selection is `all`. In `all` mode quotas are omitted. In `byDifficulty` mode all three quotas are nonnegative integers, their sum is positive and each quota must fit the pool before publication.

Validation: nonblank title up to 200 characters, category up to 100, positive integer duration, four distinct nonblank options, integer correctIndex 0–3, weight greater than 0 and at most 20, nonnegative penalty, difficulty `easy|medium|hard`, optional HTTPS image URLs up to 500 characters. Weight and penalty allow at most two decimal places. Question positions are derived from array order. Publication requires a valid nonempty pool and feasible quotas.

### PATCH /quizzes/{quizId}

Accepts a partial object containing `title`, `description`, `category`, `durationSeconds`, `coverImageUrl`, `isPublished`, `status`, `scoring`, `selection`. Nested scoring/selection objects are replaced as complete objects. Returns QuizSummary. Existing attempt snapshots remain unchanged. Once any attempt exists, changes to question content, scoring, selection or duration return 409; the teacher can create a new quiz instead. Metadata may still change. Lifecycle transitions are draft → published → closed. Closing is permanent; a new quiz is required to reopen participation. PATCH with {"status":"closed"} closes the quiz. The legacy isPublished field is true only in published state; if both fields are supplied they must agree. A published quiz cannot return to draft. Creation permits draft or published only. Closing prevents new attempts but preserves existing deadlines. The backend serializes closing and attempt creation using a quiz row lock. Invalid transitions return 409 QUIZ_STATE_CONFLICT.

### DELETE /quizzes/{quizId}

Returns 204 with no body. Returns 409 if attempts exist; historical records are not silently deleted.

### Question endpoints

GET `/quizzes/{quizId}/questions` returns an ordered array of teacher-only DTOs:
```json
{"id":"question-id","prompt":"Question?","options":["A","B","C","D"],"correctIndex":0,"weight":2,"difficulty":"easy","imageUrl":null,"position":0}
```
POST accepts the authoring fields without `id` or `position`, appends the question and returns the created DTO (201). PATCH accepts partial authoring fields; when options change, correctIndex must be supplied. DELETE returns 204. The backend maintains positions and validates publication invariants; invalidating a published pool returns 409. The same attempt-history restrictions apply as for quiz updates.

## 5. Attempts, timing, scoring and correction

### POST /quizzes/{quizId}/attempts

No request body. Returns 201:
```json
{"attemptId":"attempt-id","quizId":"quiz-id","quizTitle":"Python Basics","startedAt":"2026-12-23T12:00:00Z","expiresAt":"2026-12-23T12:03:00Z","serverTimeUtc":"2026-12-23T12:00:00Z","durationSeconds":180,"questions":[{"id":"question-id","prompt":"Which keyword defines a function?","options":[{"id":"option-1","label":"def"},{"id":"option-2","label":"class"},{"id":"option-3","label":"for"},{"id":"option-4","label":"return"}],"weight":2,"imageUrl":null}]}
```

The backend randomly samples without replacement according to difficulty quotas (or uses the full pool in `all` mode), persists the selected questions and option order, and freezes the scoring rules. It records the start and expiry timestamps. No answer key (`correctIndex`, `isCorrect`, `is_correct`, `correctOptionId`, or equivalent) is sent to students until correction release. New attempts require published status; otherwise return 409 QUIZ_NOT_OPEN. Existing active attempts remain resumable after closure. Teachers cannot start student attempts. Each student may start exactly one attempt per quiz. The backend enforces a database UNIQUE constraint on (student_id, quiz_id), using the actual student foreign-key column. An existing active attempt returns 409 `ATTEMPT_ACTIVE` with its attemptId so the student can resume the same attempt. An existing submitted or expired attempt returns 409 `ATTEMPT_LIMIT_REACHED`. Concurrent starts cannot create duplicate attempts. No retakes or resets are allowed.

### GET /attempts/{attemptId}

Returns the same start DTO for an active attempt, with fresh `serverTimeUtc`. The browser derives remaining time from the server clock and elapsed monotonic time. Refreshing cannot reset the deadline. Unsaved selections may be restored locally by attempt ID; the server does not accept incremental answers in this MVP. Terminal attempts return 409; the frontend retrieves the result instead.

### POST /attempts/{attemptId}/submit

```json
{"answers":{"question-id":"option-1"}}
```

Unanswered questions are omitted. The server verifies ownership, state, deadline, selected question membership and option membership. Invalid answer IDs return 422. The client never supplies authoritative scores, timestamps, duration or status. A transaction and row lock prevent double submission.

Response 200:
```json
{"attemptId":"attempt-id","quizId":"quiz-id","quizTitle":"Python Basics","earnedPoints":2,"maxPoints":2,"percentage":100,"correctCount":1,"totalQuestions":1,"durationSeconds":42,"status":"submitted","submittedAt":"2026-12-23T12:00:42Z"}
```

Scoring: correct = question weight; incorrect = negative configured penalty; unanswered = 0. Sum all contributions and round the final score to two decimal places. Negative totals are retained. `maxPoints` is the sum of selected weights; `percentage` is earnedPoints/maxPoints × 100, rounded to two decimals. Accuracy is correctCount/totalQuestions × 100 and is separate from score percentage. Example: five correct answers worth 2 each and two incorrect answers with penalty 0.5 yield 9 points.

The server accepts submission through `expiresAt + 3 seconds` inclusive. After that it marks the attempt expired and returns 409 with `ATTEMPT_EXPIRED`; no late answers receive points. The frontend auto-submits current selections when its displayed timer reaches zero, but the server remains authoritative. Expired attempts have zero points and are excluded from ranking. A repeated submission returns 409 `ALREADY_SUBMITTED`; GET result recovers a successful submission if the network response was lost. Duration is measured by the server, capped at the configured quiz duration for accepted submissions. Expired state is persisted when the server next processes the attempt; expired attempts permanently consume the single attempt allowance.

### GET /attempts/{attemptId}/result

Returns the AttemptResult fields plus `correctionAvailable` (boolean) and `correction` (array or null). For submitted attempts, the score is available immediately, but correctionAvailable is false and correction is null until the quiz is closed and all active attempts have submitted or passed their server deadline including the three-second grace period. Once both conditions hold, correctionAvailable is true and correction contains the detailed entries. The server evaluates expired attempts when checking release; no background job is required. Expired attempts always have correctionAvailable false. For expired attempts, status is `expired`, score and correct count are zero, `submittedAt` is null and correction is null. Active attempts return 409. Example correction entry:
```json
{"questionId":"question-id","prompt":"Which keyword defines a function?","selectedOptionId":"option-1","correctOptionId":"option-1","options":[{"id":"option-1","label":"def"},{"id":"option-2","label":"class"},{"id":"option-3","label":"for"},{"id":"option-4","label":"return"}],"isCorrect":true,"pointsAwarded":2}
```

Unanswered entries have null selectedOptionId and zero points. The submission response contains aggregate results only, never answer keys or per-question correctness. The result endpoint enforces delayed correction on the server, not merely by hiding UI elements. All student-facing endpoints and Mock mode obey the same release rule. Students cannot retake the quiz. Student history and teacher analytics endpoints are outside the required MVP.

## 6. Imports

### POST /quizzes/import

```json
{"format":"csv","content":"prompt,optA,optB,optC,optD,correctIndex,weight,imageUrl,difficulty\nQuestion?,A,B,C,D,0,2,,easy"}
```

For JSON, `format` is `json` and `content` is a string containing a JSON array of authoring DTOs. Missing difficulty defaults to `medium` for legacy imports. The CSV header uses the names above; imageUrl and difficulty columns are optional. UTF-8 input is limited to 1 MiB and 500 data rows. Invalid whole-file format returns 400; invalid request fields return 422. Each valid row is imported into the teacher's draft UI; invalid rows are reported independently. Nothing is persisted until quiz creation or explicit question creation.

Response 200 (including partial success):
```json
{"sourceFormat":"csv","totalRows":2,"importedCount":1,"rejectedCount":1,"importedQuestions":[{"prompt":"Question?","options":["A","B","C","D"],"correctIndex":0,"weight":2,"difficulty":"easy","imageUrl":null}],"rejectedRows":[{"rowNumber":3,"rawPreview":"Invalid row","reasons":["Missing option"]}]}
```

CSV rowNumber is the physical starting line of the record (header = 1); JSON rowNumber is array index + 1. Imported and rejected counts sum to totalRows. Raw previews are bounded to 200 characters and rendered as plain text.

### POST /integrations/opentdb/import

```json
{"amount":3,"categoryId":18,"difficulty":"medium"}
```

Amount is an integer from 1 to 50. categoryId and difficulty are optional; category 18 (Computer Science) is the default. The backend requests multiple-choice questions, decodes HTML entities, shuffles options while retaining the correct index, maps difficulty, and assigns default weight 2. It validates imported questions. Timeout is 8 seconds; cache TTL is 300 seconds, keyed by normalized request. Valid cached data can be used when the provider is unavailable; without valid cache return 503. `simulateDowntime` is a Mock-only test control and is never sent to Live API.

Response 200:
```json
{"importedCount":1,"cached":false,"source":"opentdb","questions":[{"prompt":"Question?","options":["A","B","C","D"],"correctIndex":0,"weight":2,"difficulty":"medium","imageUrl":null}]}
```

`source` is `opentdb` or `cache`; cached is true only for cache responses. No questions are persisted by this endpoint.

## 7. Leaderboard

GET `/leaderboard?quiz_id=quiz-id` returns an array. The quiz_id UUID query parameter is mandatory; missing or malformed values return 422. Unknown or draft quizzes return 404. There is no global ranking.
```json
[{"rank":1,"studentId":"student-id","studentName":"Demo Student","quizId":"quiz-id","quizTitle":"Python Basics","weightedScore":10,"maxPoints":10,"accuracyPercent":100,"completionSeconds":74,"submittedAt":"2026-12-23T12:01:14Z"}]
```

Only submitted attempts from published or closed quizzes are included; closing preserves leaderboard entries. Each student has at most one submitted attempt per quiz. Order entries by weighted score descending, completion duration ascending, submission timestamp ascending, then attempt UUID ascending. Assign sequential ranks within the requested quiz only. Never combine entries from different quizzes. The frontend route is `/leaderboard/:quizId`; any leaderboard navigation without a quiz ID displays a quiz selector, not a global ranking. The backend computes all rankings. Empty results return `[]`. Public results expose display names, not emails, answer keys or credentials.

## 8. Health and error handling

GET `/health` preserves the existing fields `status`, `service`, `version`, `environment`, `database_configured`, `server_time_utc`. The database_configured flag indicates configuration, not verified connectivity.

| Status | Meaning | Frontend behavior |
|---|---|---|
| 400 / 422 | Invalid input | Show validation feedback |
| 401 | Invalid authentication | Login again (except login errors) |
| 403 | Forbidden | Access denied |
| 404 | Missing resource | Not-found state |
| 409 | Conflict | Explain conflict; recover result where applicable |
| 500 | Internal error | Generic error; no stack traces |
| 429 | Rate limited | Show retry guidance |
| 502 / 503 / 504 | Unavailable | Explicit retry option |
| No HTTP response | Network failure | Network error; no simulated success |

Support FastAPI string `detail` and validation arrays containing `loc`, `msg`, `type`. Attempt conflicts use structured detail, for example:
```json
{"detail":{"code":"ATTEMPT_EXPIRED","message":"The attempt deadline has passed."}}
```

Registration errors use structured detail with `INVALID_INVITATION_CODE`, `EMAIL_ALREADY_EXISTS` or `TOO_MANY_REQUESTS` as applicable. Stable attempt conflict codes: `ATTEMPT_EXPIRED`, `ALREADY_SUBMITTED`, `ATTEMPT_ACTIVE`, `ATTEMPT_LIMIT_REACHED`, `ATTEMPT_NOT_ACTIVE`, `ATTEMPT_NOT_FINISHED`. Quiz conflicts use `QUIZ_NOT_OPEN` and `QUIZ_STATE_CONFLICT`. The adapter handles all detail formats and empty 204 responses. Live errors never trigger an automatic fallback to Mock. POST requests are not automatically retried without idempotency guarantees.

## 9. Frontend implementation rules

- React pages use typed API functions rather than direct fetch calls. Mock and HTTP adapters implement the same interface and response semantics, including failures and latency.
- Update TypeScript types and Pydantic schemas together. Normalize nullable values and validate external response shapes at the adapter boundary. Keep teacher authoring DTOs separate from student arena DTOs.
- Development supports Mock mode; production Live builds exclude Mock credentials, answer fixtures and simulated authentication. Switching modes clears incompatible sessions and attempt state.
- Handle loading, empty, error and success states; prevent duplicate submissions while requests are pending. Display Resume for an active attempt, View result for a submitted attempt, and Expired for an expired attempt; never offer Retake. Show the aggregate score immediately and a correction-locked message until correctionAvailable is true; refresh the result to retrieve released correction. Teachers have a Close Quiz action; closed quizzes cannot be reopened. Recover the existing attempt ID from an active-start conflict. Display French/Arabic messages with RTL support. Route guards improve UX but never replace backend authorization.
- Use HTTPS in production, restrict CORS to authorized origins, use ORM queries and validate inputs. Do not expose secrets in Vite variables or commit environment files.

## 10. Implementation baseline and delivery

Source baseline: `main` e78a416, `feat` d934c51, `feat-auth-rbac` 5d21188, professor's Project 8 specification. These are historical snapshots, not live deployment verification.

| Area | Observed baseline | Required work |
|---|---|---|
| Health | Implemented | Preserve compatibility |
| Login | Implemented in auth branch | Integrate and test; add `/auth/me` |
| Registration | Frontend form only | Implement both roles and atomic invitation consumption |
| Quiz list/detail/update/delete | Routes in main, not registered; snake_case DTOs | Integrate with authorization and target DTOs |
| Quiz creation/questions | Models and schemas partially present | Implement atomic creation, question routes and scoring/selection settings |
| Attempts/results | Frontend mock and database models | Implement server timing, snapshots, scoring, correction and recovery |
| Imports/leaderboard | Frontend calls and mocks | Implement backend endpoints |
| Frontend | Existing Mock/Live service | Align types, adapters and UI with this contract |

The backend will update database migrations, services, routes and OpenAPI. Before adding the unique attempt constraint, existing duplicate student/quiz records must be reviewed and resolved without silently deleting historical results. The frontend will update types, mocks, HTTP adapters and pages. Each change will be reviewed through a pull request to `develop`; integration will be tested before release to `main`.

### Acceptance checklist

- [ ] OpenAPI and TypeScript DTOs match the contract; all examples parse and nullable fields are handled.
- [ ] Student and teacher registration, duplicate email, invalid/expired/used invitation, concurrent invitation redemption, password hashing and rate limiting are tested.
- [ ] Leaderboard requires quiz_id, rejects invalid or missing IDs, and never includes entries from another quiz.
- [ ] Valid/invalid login, expired JWT, teacher/student roles and ownership are tested.
- [ ] Quiz creation, editing, publication, permanent closure, deletion restrictions and question validation work.
- [ ] Difficulty sampling, weighted scoring, unanswered answers and negative scores are tested.
- [ ] Attempt start never exposes answer keys; refresh preserves deadline; late and concurrent submissions are rejected. Repeated and concurrent starts cannot create a second attempt, including after submission or expiry; refreshing resumes the original attempt without resetting its deadline.
- [ ] Result recovery works; correction is withheld before closure and while any attempt remains active, including during grace; closing blocks new starts but allows existing submissions; correction is released only after all attempts finish or expire; closed quizzes retain leaderboard entries; leaderboard ordering and one entry per student per quiz are verified.
- [ ] Dirty CSV/JSON import reports row-specific errors; OpenTDB timeout/cache/503 are tested.
- [ ] Mock and Live error behavior matches, including 401, 403, 404, 409, 422 and 204.
- [ ] At least five pure business unit tests and two HTTP-to-test-database integration tests satisfy the course requirements.
- [ ] Frontend lint, formatting, typecheck, build and functional tests pass; production has no Mock answer fixtures or secrets.

Changes to this contract will be versioned alongside the corresponding implementation. Endpoint availability is established by implementation and tests, not by inclusion in this document.
