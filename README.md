# TechJobs & Internships

Search real tech jobs and internships in one place — filter by role, employment type, and remote status, powered by live listings pulled from across the web.

**Live application:** https://www.didatech.tech

**Demo video:** https://youtu.be/DkYpUeAKvdc

## Table of Contents
- [The Problem It Solves](#the-problem-it-solves)
- [Features](#features)
- [The API](#the-api)
- [Running It Locally](#running-it-locally)
- [Deployment](#deployment)
- [Security: How the API Key Is Handled](#security-how-the-api-key-is-handled)
- [Error Handling](#error-handling)
- [Challenges and How They Were Solved](#challenges-and-how-they-were-solved)
- [Credits and Attribution](#credits-and-attribution)
- [Project Structure](#project-structure)

## The Problem It Solves

Job boards are often bloated, cluttered with ads, and hard to filter quickly — especially for students and early-career developers hunting for both full-time roles and internships at the same time. TechJobs & Internships strips this down to exactly what matters: search a role or skill, filter by employment type (including internships specifically), and see clean, real results with a direct link to apply.

## Features

- Search real job and internship listings by title, skill, or location.
- Filter by employment type: full-time, part-time, contract, or internship.
- Filter by date posted (today, last 3 days, this week, this month) and remote-only.
- Sort results by relevance or newest first.
- Internship listings are visually tagged, so they're easy to spot at a glance.
- Graceful error handling for empty results, API failures, and network issues.
- Auto-loads a general set of developer jobs and internships on first visit, so the page is never empty.

## The API

This application uses the **JSearch API**, available via RapidAPI, which aggregates live job listings from sources including Google for Jobs, LinkedIn, Indeed, and Glassdoor.

- Provider: OpenWeb Ninja
- Marketplace: https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
- Endpoint used: `https://jsearch.p.rapidapi.com/search-v2`
- API key registration: free tier available through RapidAPI (requires a RapidAPI account)

## Running It Locally

### Prerequisites
- Node.js (v18 or later recommended)
- npm
- A free RapidAPI account with a JSearch API key

### Steps

**Clone the repository**

    git clone https://github.com/didier-abizera/Techjobs-internships-.git
    cd Techjobs-internships-

**Create your configuration file**

The real `.env` file is not included in the repository, since it holds the API key. Copy the provided template and add your own key:

    cp .env.example .env

Then open `.env` and replace the placeholder with your own RapidAPI key:

    RAPIDAPI_KEY=your_key_here
    PORT=3000

**Install dependencies**

    npm install

**Run the app**

    node server.js

**Open the application**

Visit `http://localhost:3000` in your browser and search for something like "frontend developer" or "software engineering intern".

## Deployment

The application is deployed across three servers: two web servers that each run the app, and one load balancer that distributes traffic between them.

| Role | Address |
|---|---|
| Web server 1 | 44.211.141.16 |
| Web server 2 | 34.227.115.24 |
| Load balancer | 52.91.67.249 |

Traffic reaches the application through the load balancer at **https://www.didatech.tech** (plain HTTP requests are automatically redirected to HTTPS).

### Step 1: Deploy to each web server

On both web servers, the same steps were followed.

**Install Node.js and git**

    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt install nodejs git -y

**Clone the repository onto the server**

    git clone https://github.com/didier-abizera/Techjobs-internships-.git
    cd Techjobs-internships-

**Create the `.env` file directly on the server**

Because `.env` is excluded from the repository, it's created by hand on each server. This means the API key is placed directly on the machines and never travels through version control:

    cat > .env << 'EOF'
    RAPIDAPI_KEY=your_key_here
    PORT=3000
    EOF

**Install dependencies and run persistently with pm2**

    npm install
    sudo npm install -g pm2
    pm2 start server.js --name techjobs
    pm2 startup
    pm2 save

`pm2` keeps the app running in the background, restarts it automatically if it crashes, and brings it back up if the server reboots.

### Step 2: Configure the load balancer (HAProxy)

The load balancer uses HAProxy configured for round-robin distribution between the two web servers. The relevant section of `/etc/haproxy/haproxy.cfg`:

    frontend techjobs_frontend
        bind *:80
        default_backend techjobs_backend

    backend techjobs_backend
        balance roundrobin
        server web01 44.211.141.16:3000 check
        server web02 34.227.115.24:3000 check

- `balance roundrobin` distributes each incoming request to the next server in turn.
- `check` enables health checks, so a server that goes down is automatically taken out of rotation.

After editing the configuration:

    sudo haproxy -c -f /etc/haproxy/haproxy.cfg   # validate the config
    sudo systemctl restart haproxy

### Bonus: HTTPS with a real SSL certificate

A free SSL certificate was obtained from Let's Encrypt using Certbot in standalone mode, then configured directly in HAProxy:

    sudo certbot certonly --standalone -d didatech.tech -d www.didatech.tech
    sudo cat /etc/letsencrypt/live/didatech.tech/fullchain.pem /etc/letsencrypt/live/didatech.tech/privkey.pem | sudo tee /etc/haproxy/certs/didatech.tech.pem

HAProxy was then configured with an additional frontend on port 443, and the original port 80 frontend was updated to redirect all traffic to HTTPS:

    frontend techjobs_frontend
        bind *:80
        http-request redirect scheme https code 301 unless { ssl_fc }
        default_backend techjobs_backend

    frontend techjobs_https
        bind *:443 ssl crt /etc/haproxy/certs/didatech.tech.pem
        default_backend techjobs_backend

The result: any request to `http://www.didatech.tech` is automatically redirected to the secure `https://` version.

### Step 3: Verify load balancing

Requests through the load balancer were tested repeatedly to confirm both servers respond correctly:

    curl -s "https://www.didatech.tech/api/jobs?query=developer"

Multiple consecutive requests all returned `200 OK` with real job data, confirming the load balancer is correctly distributing traffic and both backend servers are healthy.

## Security: How the API Key Is Handled

The API key is protected in two ways:

**1. It is never committed to the repository.**

The key lives in `.env`, which is listed in `.gitignore`. A separate `.env.example` is committed to show the required structure without revealing the actual key. This satisfies the requirement that sensitive information is not exposed in the public repository.

**2. The key never reaches the browser.**

Rather than calling JSearch directly from frontend JavaScript (which would expose the key to anyone inspecting the page), all requests go through a small Node.js/Express backend (`server.js`). The frontend only ever calls our own `/api/jobs` route; the backend attaches the real API key server-side before forwarding the request to JSearch. The key exists only on the server and is never sent to or visible in the browser.

## Error Handling

The application handles failure cases gracefully and gives the user clear feedback:

- **Empty search:** the search button won't submit without input.
- **No results found:** a friendly message suggests trying different search words.
- **API failure (bad status from JSearch):** a clear message tells the user something went wrong and to try again shortly.
- **Network/connection failure:** a message asks the user to check their connection, instead of the page silently breaking.

## Challenges and How They Were Solved

**1. A corrupted local development environment.** Partway through the project, the WSL (Windows Subsystem for Linux) environment became corrupted, throwing "Read-only file system" errors on basic commands. This was resolved by fully unregistering and reinstalling the WSL Ubuntu distribution. Since all code was already pushed to GitHub, no work was lost — everything was re-cloned onto the fresh environment.

**2. SSH access to the deployment servers was unexpectedly blocked.** After the WSL reset, a new SSH key had to be generated and registered. Even after correctly saving the new public key to the school's server-provisioning platform and soft-rebooting the affected servers, SSH access remained blocked with "Permission denied (publickey)" errors — confirmed, through verbose SSH output, that the correct key was being offered but not yet trusted by the servers. This turned out to be a sync issue on the platform's side, ultimately resolved by contacting course staff, who reprovisioned the servers with the correct key applied.

**3. A mismatched JSearch endpoint path.** Early testing of the deployed backend returned `{"message":"Endpoint '/search' does not exist"}`. Comparing against JSearch's actual documented code sample revealed the correct endpoint was `/search-v2`, not `/search` — identified through direct API testing with `curl`.

**4. A nested API response structure.** The frontend initially failed to display any jobs, despite the backend receiving valid `200 OK` responses. Using the browser's Network tab to inspect the actual request/response confirmed the job listings were nested one level deeper than expected (`data.data.jobs`, not `data.data`). Fixing the destructuring in the frontend resolved the issue immediately.

## Credits and Attribution

- **JSearch API** — provided by OpenWeb Ninja via RapidAPI. https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch
- **Express** — Node.js web framework used for the backend. https://expressjs.com
- **node-fetch** — used to make HTTP requests from the backend to JSearch.
- **dotenv** — used to load environment variables (the API key) securely.
- **pm2** — process manager used to keep the app running persistently on the deployment servers.
- **HAProxy** — load balancer software running on the load balancer server.
- **Let's Encrypt / Certbot** — free SSL certificate provider used to enable HTTPS. https://letsencrypt.org

Job data is provided by JSearch, which aggregates listings from third-party job boards. Availability and accuracy of listings depend on those original sources.

## Project Structure

    Techjobs-internships-/
    ├── server.js            # Express backend — holds the API key, proxies requests to JSearch
    ├── package.json         # Project dependencies
    ├── .env                 # Real API key (not committed — created locally / on server)
    ├── .env.example         # Template showing the required config structure
    ├── .gitignore           # Excludes .env so the key is never committed
    ├── public/
    │   ├── index.html       # Page structure and layout
    │   ├── style.css        # Styling — developer console theme
    │   └── script.js        # Search, filtering, sorting, error handling, job card rendering
    └── README.md            # This file
