# Smart Medical-Waste Collection & Segregation System

A functional software prototype built for the SIH problem statement
*"Design and Develop a Smart Mobile Medical-Waste Collection and
Segregation System."*

This is a **software simulation** of an autonomous hospital
waste-collection robot end-to-end: a hospital staff member requests a
collection, a robot is dispatched, it travels across a simulated
hospital floor map, arrives at the station, a waste image is
identified, the AI classification module (a clearly-marked mock/AI
simulation) determines the waste category, the robot animates sorting
the waste into the correct compartment, and the complete event is
written to MongoDB and reflected live on the dashboard.

No physical robot, camera, or hardware is required to run or demo
this project.

---

## Tech stack

- **Frontend:** HTML5, vanilla CSS, vanilla JavaScript (no frameworks)
- **Backend:** Node.js + Express.js (REST API, JSON)
- **Database:** MongoDB + Mongoose

---

## Project structure

```
medical-waste-system/
├── server.js                  Express app entrypoint, DB connection, robot seeding
├── package.json
├── .env
│
├── config/
│   └── wasteCategories.js     Configurable waste-type -> segregation-category rules
│
├── models/
│   ├── Robot.js
│   └── Collection.js
│
├── routes/
│   ├── collectionRoutes.js
│   ├── robotRoutes.js
│   ├── analysisRoutes.js
│   └── dashboardRoutes.js
│
├── controllers/
│   ├── collectionController.js
│   ├── robotController.js
│   ├── analysisController.js
│   └── dashboardController.js
│
├── services/
│   ├── robotSimulation.js     The state machine: dispatch -> travel -> arrive -> ... -> completed
│   └── wasteClassifier.js     Mock AI classification module (structured to swap in a real model)
│
├── public/
│   ├── index.html             Redirects to dashboard.html
│   ├── dashboard.html
│   ├── robot-mission.html     The core live robot-simulation page
│   ├── history.html
│   ├── css/
│   │   ├── style.css
│   │   ├── dashboard.css
│   │   └── robot.css
│   └── js/
│       ├── dashboard.js
│       ├── robot-mission.js
│       └── history.js
│
└── README.md
```

---

## Setup

### 1. Prerequisites

- Node.js 18+
- A running MongoDB instance (local install, or a free MongoDB Atlas cluster)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment

```bash
cp .env.example .env
```

Edit `.env` and set `MONGODB_URI` to your MongoDB connection string.
The default assumes a local MongoDB on `mongodb://127.0.0.1:27017`.

### 4. Run

```bash
npm start
```

You should see:

```
Connected to MongoDB at ...
Seeded default robot R01.

Smart Medical-Waste Collection & Segregation System
Server running at http://localhost:5000
Open http://localhost:5000/ to begin.
```

Open **http://localhost:5000/** in your browser (it redirects to the dashboard).

For development with auto-restart: `npm run dev` (requires `nodemon`, already listed as a dev dependency).

---

## Demo walkthrough

1. Open the **Dashboard**. The robot card, stats, and recent collections table are all live from MongoDB via the REST API.
2. Under **Request Collection**, choose a location (e.g. `ICU`) and station, then click **Request Collection**.
3. You're taken to **Robot Mission**, which polls `GET /api/collections/:id` every second and renders whatever is actually in the database - nothing here is hardcoded UI:
   - `REQUESTED` → `DISPATCHED` → `TRAVELLING` (the robot marker animates across the hospital map)
   - `ARRIVED` → `WAITING_FOR_IMAGE` (an upload box appears)
4. Upload any image and click **Analyze Waste**. This calls `POST /api/analyze`, which runs the mock classifier, moves the mission to `CLASSIFIED`, then automatically to `SEGREGATING` (the sorting/compartment animation plays), then `COMPLETED`.
5. Return to the **Dashboard** - the new mission now appears in Recent Collections and the stats/category breakdown update automatically.
6. **History** shows the full traceability log with a status filter.

This entire flow works without ever touching the database by hand.

---

## REST API

| Method | Endpoint                | Description                                   |
|--------|--------------------------|------------------------------------------------|
| POST   | `/api/collections`       | Create a collection request, assign + dispatch a robot |
| GET    | `/api/collections`       | List collections (optional `?status=` filter, `?limit=`) |
| GET    | `/api/collections/:id`   | Get one mission (used by the live poller)     |
| PUT    | `/api/collections/:id`   | Update a mission record                       |
| GET    | `/api/robot`             | List robot fleet status                       |
| PUT    | `/api/robot/:id`         | Update a robot record (id = robotId, e.g. `R01`) |
| POST   | `/api/analyze`           | Submit a waste image for classification       |
| GET    | `/api/dashboard`         | Aggregated dashboard data                      |
| GET    | `/api/analytics`         | Category/day breakdowns                        |

Standard HTTP status codes are used throughout (`201` created, `200` ok, `400` invalid request, `404` not found, `500` server error), and every failure path returns a JSON `{ "error": "..." }` message - nothing fails silently.

---

## Robot mission state machine

```
REQUESTED → DISPATCHED → TRAVELLING → ARRIVED → WAITING_FOR_IMAGE
→ ANALYZING → CLASSIFIED → SEGREGATING → COMPLETED
```

All transitions live in `services/robotSimulation.js`, which is the
single source of truth for mission state. The frontend never fakes a
transition locally - it always reflects what's actually stored in
MongoDB.

---

## Important notes on the "AI" and waste-category rules

- `services/wasteClassifier.js` is a **mock/simulation classifier**, not a trained ML model. It is structured so a real computer-vision model or API can be substituted in later without touching any other code - see the comments in that file.
- `config/wasteCategories.js` contains **placeholder** waste-type → segregation-category mappings for demo purposes. These have **not** been validated against the Bio-Medical Waste Management Rules or any specific hospital SOP, and must be reviewed by a qualified biomedical-waste officer before any real-world use. The rules are centralized in this one file specifically so they're easy to update later.

---

## Future hardware extension

The simulation intentionally uses the same function names a real robot
integration would use: `dispatchRobot()`, `moveRobot()`,
`arriveAtStation()`, `startSorting()`, `stopRobot()` (all in
`services/robotSimulation.js`). Today these update timers and MongoDB.
Later, they can be reimplemented to talk to a real robot controller /
Raspberry Pi / microcontroller over MQTT, serial, or HTTP, without
changing any of the calling code in the controllers or frontend.

```
Current:  Frontend → Express → Robot Simulation
Future:   Frontend → Express → Robot Controller → Raspberry Pi / MCU → Motors + Sensors + Camera
```

---

## Notes / scope

This is a 5-day hackathon prototype. It deliberately does **not**
include ROS, LiDAR, SLAM, real autonomous navigation, PCB/robotic-arm
hardware, or microservice/Kubernetes infrastructure - all of that is
out of scope by design. The goal is a convincing, fully working
end-to-end software simulation with real persistence and a clean
architecture that a real robot could be wired into later.
